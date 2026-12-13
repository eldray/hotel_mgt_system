import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { FoliosService } from '../folios/folios.service';
import { CreateMenuItemDto } from './dto/create-menu-item.dto';
import { CreateTableDto } from './dto/create-table.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { SettleOrderDto } from './dto/settle-order.dto';

export const POS_ORDER_STATUS_FLOW: Record<string, string[]> = {
  OPEN: ['SENT_TO_KITCHEN', 'CANCELLED'],
  SENT_TO_KITCHEN: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['SERVED'],
  SERVED: ['BILLED'],
  BILLED: [],
  CANCELLED: [],
};

export function assertValidPosOrderTransition(from: string, to: string) {
  const allowed = POS_ORDER_STATUS_FLOW[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(
      `Cannot move order from ${from} to ${to}. Allowed: ${allowed.join(', ') || 'none'}.`,
    );
  }
}

export function computeOrderTotal(items: { quantity: number; unitPrice: any }[]): number {
  return Math.round(items.reduce((sum, i) => sum + i.quantity * Number(i.unitPrice), 0) * 100) / 100;
}

@Injectable()
export class PosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly folios: FoliosService,
  ) {}

  async listMenu(propertyId: string, department?: string) {
    return this.prisma.menuItem.findMany({
      where: { propertyId, isAvailable: true, ...(department ? { department: department as any } : {}) },
      orderBy: [{ department: 'asc' }, { category: 'asc' }],
    });
  }

  async createMenuItem(propertyId: string, dto: CreateMenuItemDto) {
    return this.prisma.menuItem.create({ data: { propertyId, ...dto } });
  }

  async listTables(propertyId: string, department?: string) {
    return this.prisma.pOSTable.findMany({
      where: { propertyId, ...(department ? { department: department as any } : {}) },
      orderBy: { label: 'asc' },
    });
  }

  async createTable(propertyId: string, dto: CreateTableDto) {
    return this.prisma.pOSTable.create({ data: { propertyId, ...dto } });
  }

  async listOrders(propertyId: string, status?: string) {
    return this.prisma.pOSOrder.findMany({
      where: { propertyId, ...(status ? { status: status as any } : {}) },
      include: { items: { include: { menuItem: true } }, table: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createOrder(propertyId: string, waiterUserId: string, dto: CreateOrderDto) {
    if (dto.tableId) {
      const table = await this.prisma.pOSTable.findUnique({ where: { id: dto.tableId } });
      if (!table || table.propertyId !== propertyId) {
        throw new NotFoundException('Table not found.');
      }
      if (table.department !== dto.department) {
        throw new BadRequestException('Table belongs to a different department.');
      }
    }

    const menuItems = await this.prisma.menuItem.findMany({
      where: { id: { in: dto.items.map((i) => i.menuItemId) }, propertyId },
    });
    if (menuItems.length !== new Set(dto.items.map((i) => i.menuItemId)).size) {
      throw new NotFoundException('One or more menu items were not found for this property.');
    }
    const priceById = new Map(menuItems.map((m: any) => [m.id, m.price]));

    return this.prisma.$transaction(async (tx: any) => {
      const order = await tx.pOSOrder.create({
        data: {
          propertyId,
          department: dto.department,
          tableId: dto.tableId,
          waiterUserId,
          items: {
            create: dto.items.map((i) => ({
              menuItemId: i.menuItemId,
              quantity: i.quantity,
              unitPrice: priceById.get(i.menuItemId), // snapshot — later price changes don't retroactively alter open orders
              notes: i.notes,
            })),
          },
        },
        include: { items: true },
      });

      if (dto.tableId) {
        await tx.pOSTable.update({ where: { id: dto.tableId }, data: { status: 'OCCUPIED' } });
      }

      return order;
    });
  }

  async updateStatus(propertyId: string, orderId: string, newStatus: string) {
    const order = await this.prisma.pOSOrder.findUnique({ where: { id: orderId } });
    if (!order || order.propertyId !== propertyId) {
      throw new NotFoundException('Order not found.');
    }
    assertValidPosOrderTransition(order.status, newStatus);
    return this.prisma.pOSOrder.update({ where: { id: orderId }, data: { status: newStatus as any } });
  }

  // Settlement (section 22): CASH/CARD/MOBILE_MONEY are recorded on the
  // order itself (this scope deliberately doesn't route walk-in POS
  // payments through the central Payment ledger, which requires a
  // Folio — a walk-in restaurant customer has none; see README).
  // ROOM_CHARGE genuinely posts to the guest's real folio via
  // FoliosService, the same one Front Desk and Billing use.
  async settle(propertyId: string, orderId: string, dto: SettleOrderDto) {
    const order = await this.prisma.pOSOrder.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order || order.propertyId !== propertyId) {
      throw new NotFoundException('Order not found.');
    }
    assertValidPosOrderTransition(order.status, 'BILLED');

    const total = computeOrderTotal(order.items);

    if (dto.method === 'ROOM_CHARGE') {
      await this.folios.chargeActiveStayByRoom(propertyId, dto.roomId!, {
        description: `${order.department} order #${order.id.slice(0, 8)}`,
        amount: total,
        department: order.department.toLowerCase(),
      });
    }

    const updated = await this.prisma.pOSOrder.update({
      where: { id: orderId },
      data: { status: 'BILLED', settlementMethod: dto.method, settledAt: new Date() },
    });

    if (order.tableId) {
      await this.prisma.pOSTable.update({ where: { id: order.tableId }, data: { status: 'AVAILABLE' } });
    }

    return { ...updated, total };
  }
}
