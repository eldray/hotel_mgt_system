import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { CreateMaintenanceTicketDto } from './dto/create-ticket.dto';
import { assertValidManualTransition } from '../rooms/room-status.rules';

const VALID_STATUS_FLOW: Record<string, string[]> = {
  OPEN: ['ASSIGNED', 'CLOSED'],
  ASSIGNED: ['IN_PROGRESS', 'OPEN'],
  IN_PROGRESS: ['WAITING_FOR_PARTS', 'COMPLETED'],
  WAITING_FOR_PARTS: ['IN_PROGRESS'],
  COMPLETED: ['CLOSED'],
  CLOSED: [],
};

@Injectable()
export class MaintenanceService {
  constructor(private readonly prisma: PrismaService) {}

  async list(propertyId: string, status?: string) {
    return this.prisma.maintenanceTicket.findMany({
      where: { propertyId, ...(status ? { status: status as any } : {}) },
      include: { room: true },
      orderBy: [{ priority: 'desc' }, { reportedAt: 'asc' }],
    });
  }

  async create(propertyId: string, reportedByUserId: string, dto: CreateMaintenanceTicketDto) {
    const { blockRoom, ...ticketData } = dto;

    if (dto.roomId) {
      const room = await this.prisma.room.findUnique({ where: { id: dto.roomId } });
      if (!room || room.propertyId !== propertyId) {
        throw new NotFoundException('Room not found.');
      }
    }

    return this.prisma.$transaction(async (tx: any) => {
      const ticket = await tx.maintenanceTicket.create({
        data: { propertyId, reportedByUserId, ...ticketData },
      });

      if (blockRoom && dto.roomId) {
        const room = await tx.room.findUnique({ where: { id: dto.roomId } });
        // Only flip the room if it's in a state where MAINTENANCE is a
        // valid manual transition (see room-status.rules) — e.g. skip
        // silently if the room is currently OCCUPIED/RESERVED, since a
        // guest may still be in it; staff can flag it once vacated.
        try {
          assertValidManualTransition(room.status, 'MAINTENANCE');
          await tx.room.update({ where: { id: dto.roomId }, data: { status: 'MAINTENANCE' } });
        } catch {
          // Not a valid transition right now — ticket is still created,
          // just without blocking the room. Not re-thrown: reporting an
          // issue must never fail just because the room can't be blocked yet.
        }
      }

      return ticket;
    });
  }

  async updateStatus(propertyId: string, ticketId: string, newStatus: string, assignedTechnicianUserId?: string) {
    const ticket = await this.prisma.maintenanceTicket.findUnique({ where: { id: ticketId } });
    if (!ticket || ticket.propertyId !== propertyId) {
      throw new NotFoundException('Maintenance ticket not found.');
    }
    const allowed = VALID_STATUS_FLOW[ticket.status] ?? [];
    if (!allowed.includes(newStatus)) {
      throw new BadRequestException(
        `Cannot move ticket from ${ticket.status} to ${newStatus}. Allowed: ${allowed.join(', ') || 'none'}.`,
      );
    }
    return this.prisma.maintenanceTicket.update({
      where: { id: ticketId },
      data: {
        status: newStatus as any,
        ...(assignedTechnicianUserId ? { assignedTechnicianUserId } : {}),
        ...(newStatus === 'COMPLETED' ? { completedAt: new Date() } : {}),
      },
    });
  }
}
