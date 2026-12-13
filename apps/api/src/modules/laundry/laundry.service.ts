import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { FoliosService } from '../folios/folios.service';
import { CreateLaundryOrderDto } from './dto/create-laundry-order.dto';

// Not every item needs every step (a dry-clean item skips WASHING/DRYING
// entirely, e.g.), so this is deliberately a graph, not a strict line —
// any of these "next" states is valid from a given current state.
export const LAUNDRY_STATUS_FLOW: Record<string, string[]> = {
  RECEIVED: ['WASHING', 'READY'],
  WASHING: ['DRYING', 'IRONING', 'READY'],
  DRYING: ['IRONING', 'READY'],
  IRONING: ['READY'],
  READY: ['DELIVERED'],
  DELIVERED: [],
};

export function assertValidLaundryTransition(from: string, to: string) {
  const allowed = LAUNDRY_STATUS_FLOW[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(
      `Cannot move laundry order from ${from} to ${to}. Allowed: ${allowed.join(', ') || 'none'}.`,
    );
  }
}

@Injectable()
export class LaundryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly folios: FoliosService,
  ) {}

  async list(propertyId: string, status?: string) {
    return this.prisma.laundryOrder.findMany({
      where: { propertyId, ...(status ? { status: status as any } : {}) },
      include: { room: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(propertyId: string, dto: CreateLaundryOrderDto) {
    const room = await this.prisma.room.findUnique({ where: { id: dto.roomId } });
    if (!room || room.propertyId !== propertyId) {
      throw new NotFoundException('Room not found.');
    }
    return this.prisma.laundryOrder.create({ data: { propertyId, ...dto } });
  }

  private async getOrder(propertyId: string, orderId: string) {
    const order = await this.prisma.laundryOrder.findUnique({ where: { id: orderId } });
    if (!order || order.propertyId !== propertyId) {
      throw new NotFoundException('Laundry order not found.');
    }
    return order;
  }

  async updateStatus(propertyId: string, orderId: string, newStatus: string) {
    const order = await this.getOrder(propertyId, orderId);
    assertValidLaundryTransition(order.status, newStatus);
    return this.prisma.laundryOrder.update({ where: { id: orderId }, data: { status: newStatus as any } });
  }

  async deliver(propertyId: string, orderId: string, chargeToRoom?: boolean) {
    const order = await this.getOrder(propertyId, orderId);
    assertValidLaundryTransition(order.status, 'DELIVERED');

    if (chargeToRoom) {
      await this.folios.chargeActiveStayByRoom(propertyId, order.roomId, {
        description: `Laundry — ${order.itemDescription}`,
        amount: Number(order.price),
        department: 'laundry',
      });
    }

    return this.prisma.laundryOrder.update({
      where: { id: orderId },
      data: { status: 'DELIVERED', deliveredAt: new Date(), chargedToRoom: !!chargeToRoom },
    });
  }
}
