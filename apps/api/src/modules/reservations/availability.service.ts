import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { ReservationStatus } from '@prisma/client';

// Statuses that actually hold inventory. Cancelled/no-show/completed
// reservations don't block new bookings for the same dates.
const BLOCKING_STATUSES: ReservationStatus[] = ['PENDING', 'CONFIRMED', 'CHECKED_IN'];

@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Two date ranges [aStart, aEnd) and [bStart, bEnd) overlap iff
   * aStart < bEnd AND aEnd > bStart. Standard half-open interval check —
   * a checkout on the same day as another's check-in does NOT count
   * as a conflict.
   */
  async countOverlappingReservations(params: {
    propertyId: string;
    roomTypeId: string;
    checkInDate: Date;
    checkOutDate: Date;
    excludeReservationId?: string;
    roomId?: string; // when set, narrows to conflicts against one specific room
  }): Promise<number> {
    return this.prisma.reservation.count({
      where: {
        propertyId: params.propertyId,
        roomTypeId: params.roomTypeId,
        status: { in: BLOCKING_STATUSES },
        checkInDate: { lt: params.checkOutDate },
        checkOutDate: { gt: params.checkInDate },
        ...(params.excludeReservationId ? { id: { not: params.excludeReservationId } } : {}),
        ...(params.roomId ? { roomId: params.roomId } : {}),
      },
    });
  }

  async isRoomTypeAvailable(params: {
    propertyId: string;
    roomTypeId: string;
    checkInDate: Date;
    checkOutDate: Date;
    excludeReservationId?: string;
  }): Promise<boolean> {
    const [totalRooms, overlapping] = await Promise.all([
      this.prisma.room.count({ where: { propertyId: params.propertyId, roomTypeId: params.roomTypeId } }),
      this.countOverlappingReservations(params),
    ]);
    return overlapping < totalRooms;
  }

  async isSpecificRoomAvailable(params: {
    propertyId: string;
    roomTypeId: string;
    roomId: string;
    checkInDate: Date;
    checkOutDate: Date;
    excludeReservationId?: string;
  }): Promise<boolean> {
    const overlapping = await this.countOverlappingReservations(params);
    return overlapping === 0;
  }
}

// LIMITATION (documented, not silently ignored): this check-then-create
// pattern closes the obvious double-booking window but isn't fully
// race-proof under high concurrency without a DB-level guarantee.
// A production hardening pass should add a Postgres EXCLUDE constraint
// using a daterange + btree_gist on (roomId, [checkInDate, checkOutDate))
// so the database itself rejects overlapping rows even under concurrent
// transactions, rather than relying solely on this application-level check.
