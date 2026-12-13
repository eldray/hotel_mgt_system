import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../config/prisma.service';
import { AvailabilityService } from './availability.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { NotificationsService } from '../notifications/notifications.service';

// Only rooms explicitly marked AVAILABLE may be checked in. DIRTY,
 // CLEANING, CLEAN, INSPECTED, RESERVED and maintenance states must not
 // be treated as ready for occupancy by omission.

@Injectable()
export class ReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(propertyId: string, dto: CreateReservationDto) {
    if (dto.checkOutDate <= dto.checkInDate) {
      throw new BadRequestException('Check-out must be after check-in.');
    }

    if (dto.roomId) {
      const roomOk = await this.availability.isSpecificRoomAvailable({
        propertyId,
        roomTypeId: dto.roomTypeId,
        roomId: dto.roomId,
        checkInDate: dto.checkInDate,
        checkOutDate: dto.checkOutDate,
      });
      if (!roomOk) {
        throw new ConflictException('This room is no longer available for the selected dates.');
      }
    } else {
      const typeOk = await this.availability.isRoomTypeAvailable({
        propertyId,
        roomTypeId: dto.roomTypeId,
        checkInDate: dto.checkInDate,
        checkOutDate: dto.checkOutDate,
      });
      if (!typeOk) {
        throw new ConflictException('No rooms of this type are available for the selected dates.');
      }
    }

    const reservation = await this.prisma.$transaction(async (tx: any) => {
      // Serialize inventory checks for this property/room type. A second
      // request waits here, then sees the reservation created by the first.
      await tx.$queryRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))',
        propertyId,
        dto.roomTypeId,
      );

      if (dto.roomId) {
        const assignedRoom = await tx.room.findFirst({
          where: { id: dto.roomId, propertyId, roomTypeId: dto.roomTypeId },
        });
        if (!assignedRoom) {
          throw new NotFoundException('The selected room does not belong to this property and room type.');
        }
      }

      const overlapWhere: any = {
        propertyId,
        roomTypeId: dto.roomTypeId,
        status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
        checkInDate: { lt: dto.checkOutDate },
        checkOutDate: { gt: dto.checkInDate },
      };
      const [totalRooms, overlappingReservations, assignedRoomOverlaps] = await Promise.all([
        tx.room.count({ where: { propertyId, roomTypeId: dto.roomTypeId } }),
        tx.reservation.count({ where: overlapWhere }),
        dto.roomId
          ? tx.reservation.count({ where: { ...overlapWhere, roomId: dto.roomId } })
          : Promise.resolve(0),
      ]);
      // Unassigned reservations also consume room-type inventory. A named
      // room can be selected only if capacity remains and that exact room
      // has no overlapping reservation already assigned to it.
      const hasCapacity =
        totalRooms > 0 &&
        overlappingReservations < totalRooms &&
        (!dto.roomId || assignedRoomOverlaps === 0);
      if (!hasCapacity) {
        throw new ConflictException(
          dto.roomId
            ? 'This room is no longer available for the selected dates.'
            : 'No rooms of this type are available for the selected dates.',
        );
      }

      return tx.reservation.create({
        data: {
          propertyId,
          confirmationNumber: generateConfirmationNumber(),
          guestId: dto.guestId,
          roomTypeId: dto.roomTypeId,
          roomId: dto.roomId,
          checkInDate: dto.checkInDate,
          checkOutDate: dto.checkOutDate,
          adults: dto.adults ?? 1,
          children: dto.children ?? 0,
          rate: dto.rate,
          source: dto.source,
          specialRequests: dto.specialRequests,
          corporateAccountId: dto.corporateAccountId,
          travelAgentId: dto.travelAgentId,
          groupBookingId: dto.groupBookingId,
          status: 'CONFIRMED',
        },
      });
    });

    // Real integration, not a disconnected notifications module: every
    // confirmed booking raises an in-app BOOKING_CONFIRMATION record
    // (section 44). Deliberately fire-and-forget-ish but still awaited
    // and NOT wrapped in try/catch — if this fails, the caller should
    // know (unlike AuditInterceptor, this isn't a side-observer; a
    // booking confirmation notification silently failing to be logged
    // is worth surfacing, not swallowing).
    await this.notifications.notify({
      propertyId,
      type: 'BOOKING_CONFIRMATION',
      title: 'Reservation confirmed',
      message: `Reservation ${reservation.confirmationNumber} confirmed for ${dto.checkInDate.toDateString()} – ${dto.checkOutDate.toDateString()}.`,
      relatedId: reservation.id,
    });

    return reservation;
  }

  async checkIn(propertyId: string, reservationId: string, roomIdOverride?: string) {
    const reservation = await this.prisma.reservation.findUnique({ where: { id: reservationId } });
    if (!reservation || reservation.propertyId !== propertyId) {
      throw new NotFoundException('Reservation not found.');
    }
    if (!['PENDING', 'CONFIRMED'].includes(reservation.status)) {
      throw new BadRequestException(
        `Reservation is ${reservation.status.toLowerCase()} and cannot be checked in.`,
      );
    }

    const roomId = roomIdOverride ?? reservation.roomId;
    if (!roomId) {
      throw new BadRequestException('No room assigned. Provide a roomId to check in.');
    }

    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room || room.propertyId !== propertyId) {
      throw new NotFoundException('Room not found.');
    }
    if (room.roomTypeId !== reservation.roomTypeId) {
      throw new BadRequestException('The assigned room does not match the reservation room type.');
    }
    if (room.status !== 'AVAILABLE') {
      throw new BadRequestException(
        `Room ${room.roomNumber} is ${room.status.toLowerCase().replace('_', ' ')} and is not ready for check-in.`,
      );
    }

    const nights = Math.max(
      1,
      Math.round(
        (reservation.checkOutDate.getTime() - reservation.checkInDate.getTime()) / (1000 * 60 * 60 * 24),
      ),
    );
    const roomChargeTotal = Number(reservation.rate) * nights;

    return this.prisma.$transaction(async (tx: any) => {
      // Conditional updates are the final concurrency guard: two check-ins
      // cannot claim the same room or reservation at the same time.
      const reservationClaim = await tx.reservation.updateMany({
        where: { id: reservationId, propertyId, status: { in: ['PENDING', 'CONFIRMED'] } },
        data: { status: 'CHECKED_IN', roomId },
      });
      if (reservationClaim.count !== 1) {
        throw new BadRequestException('This reservation has already been checked in or changed.');
      }

      const roomClaim = await tx.room.updateMany({
        where: { id: roomId, propertyId, roomTypeId: reservation.roomTypeId, status: 'AVAILABLE' },
        data: { status: 'OCCUPIED' },
      });
      if (roomClaim.count !== 1) {
        throw new BadRequestException('This room is no longer available for check-in.');
      }

      const stay = await tx.stay.create({ data: { reservationId, roomId } });
      const folio = await tx.folio.create({ data: { stayId: stay.id, propertyId } });
      await tx.folioItem.create({
        data: {
          folioId: folio.id,
          type: 'ROOM_CHARGE',
          description: `Room charge — ${nights} night(s)`,
          amount: roomChargeTotal,
          department: 'front_desk',
        },
      });

      return tx.stay.findUniqueOrThrow({ where: { id: stay.id }, include: { folio: { include: { items: true } } } });
    });
  }
}

function generateConfirmationNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = randomBytes(3).toString('hex').toUpperCase();
  return `RES-${datePart}-${randomPart}`;
}
