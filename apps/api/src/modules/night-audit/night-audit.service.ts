import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';

// Pure, directly-testable predicates — the DB query just fetches
// candidates broadly (by date/status) and these decide who's actually
// an exception, so the logic is verifiable without a database.
export function isNoShow(reservation: { status: string; checkInDate: Date }, businessDate: Date): boolean {
  return ['PENDING', 'CONFIRMED'].includes(reservation.status) && reservation.checkInDate <= businessDate;
}

export function isLateCheckout(reservation: { status: string; checkOutDate: Date }, businessDate: Date): boolean {
  return reservation.status === 'CHECKED_IN' && reservation.checkOutDate <= businessDate;
}

export function computeOccupancyPercent(roomsOccupied: number, roomsTotal: number): number {
  if (roomsTotal === 0) return 0;
  return Math.round((roomsOccupied / roomsTotal) * 10000) / 100; // 2 decimal places
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}
function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

@Injectable()
export class NightAuditService {
  constructor(private readonly prisma: PrismaService) {}

  async getExceptions(propertyId: string, businessDate: Date) {
    const reservations = await this.prisma.reservation.findMany({
      where: {
        propertyId,
        status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
      },
      include: { guest: true },
    });

    const noShows = reservations.filter((r: any) => isNoShow(r, businessDate));
    const lateCheckouts = reservations.filter((r: any) => isLateCheckout(r, businessDate));
    const openShifts = await this.prisma.cashierShift.findMany({ where: { propertyId, status: 'OPEN' } });

    return { noShows, lateCheckouts, openShifts };
  }

  private async computeSnapshot(propertyId: string, businessDate: Date) {
    const exceptions = await this.getExceptions(propertyId, businessDate);

    const dayStart = startOfDay(businessDate);
    const dayEnd = endOfDay(businessDate);

    // Revenue attribution note (documented limitation — see README):
    // check-in posts the FULL stay's room charge upfront (Phase 2 design),
    // not nightly, so "room revenue for businessDate" here means "room
    // charges actually posted on businessDate", not "room-nights consumed
    // on businessDate". A stricter nightly-posting model would require
    // reworking the check-in flow, out of scope for this pass.
    const roomChargeItems = await this.prisma.folioItem.findMany({
      where: {
        type: 'ROOM_CHARGE',
        voidedAt: null,
        createdAt: { gte: dayStart, lte: dayEnd },
        folio: { propertyId },
      },
    });
    const roomRevenue = roomChargeItems.reduce((sum: number, i: any) => sum + Number(i.amount), 0);

    const invoicesToday = await this.prisma.invoice.findMany({
      where: { propertyId, status: { not: 'VOIDED' }, issuedAt: { gte: dayStart, lte: dayEnd } },
    });
    const totalRevenue = invoicesToday.reduce((sum: number, i: any) => sum + Number(i.total), 0);
    const otherRevenue = Math.max(0, totalRevenue - roomRevenue);

    const rooms = await this.prisma.room.findMany({ where: { propertyId } });
    const roomsOccupied = rooms.filter((r: any) => r.status === 'OCCUPIED').length;
    const roomsTotal = rooms.length;

    return {
      exceptions,
      roomRevenue: Math.round(roomRevenue * 100) / 100,
      otherRevenue: Math.round(otherRevenue * 100) / 100,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      roomsOccupied,
      roomsAvailable: roomsTotal - roomsOccupied,
      occupancyPercent: computeOccupancyPercent(roomsOccupied, roomsTotal),
    };
  }

  // Preview (section 47: "audit preview") — same computation as run(),
  // without writing the locking record, so staff can review before
  // committing.
  async preview(propertyId: string, businessDate: Date) {
    return this.computeSnapshot(propertyId, businessDate);
  }

  async run(propertyId: string, businessDate: Date, userId: string) {
    const dateOnly = startOfDay(businessDate);
    const existing = await this.prisma.nightAudit.findUnique({
      where: { propertyId_businessDate: { propertyId, businessDate: dateOnly } },
    });
    if (existing && existing.status === 'COMPLETED') {
      throw new ConflictException(
        `Night audit for ${dateOnly.toDateString()} is already completed. Reopen it first to re-run.`,
      );
    }

    const snapshot = await this.computeSnapshot(propertyId, dateOnly);
    const data = {
      status: 'COMPLETED' as const,
      roomRevenue: snapshot.roomRevenue,
      otherRevenue: snapshot.otherRevenue,
      totalRevenue: snapshot.totalRevenue,
      roomsOccupied: snapshot.roomsOccupied,
      roomsAvailable: snapshot.roomsAvailable,
      occupancyPercent: snapshot.occupancyPercent,
      exceptions: snapshot.exceptions,
      startedByUserId: userId,
      completedAt: new Date(),
    };

    const audit = existing
      ? await this.prisma.nightAudit.update({
          where: { propertyId_businessDate: { propertyId, businessDate: dateOnly } },
          data,
        })
      : await this.prisma.nightAudit.create({
          data: { propertyId, businessDate: dateOnly, ...data },
        });

    return audit;
  }

  async reopen(propertyId: string, businessDate: Date, userId: string, reason: string) {
    const dateOnly = startOfDay(businessDate);
    const audit = await this.prisma.nightAudit.findUnique({
      where: { propertyId_businessDate: { propertyId, businessDate: dateOnly } },
    });
    if (!audit || audit.propertyId !== propertyId) {
      throw new NotFoundException('No completed night audit found for this date.');
    }
    if (audit.status !== 'COMPLETED') {
      throw new BadRequestException('This audit is not in a completed state.');
    }

    return this.prisma.nightAudit.update({
      where: { propertyId_businessDate: { propertyId, businessDate: dateOnly } },
      data: {
        status: 'REOPENED',
        reopenedByUserId: userId,
        reopenedAt: new Date(),
        reopenReason: reason,
      },
    });
  }

  async list(propertyId: string) {
    return this.prisma.nightAudit.findMany({ where: { propertyId }, orderBy: { businessDate: 'desc' } });
  }
}
