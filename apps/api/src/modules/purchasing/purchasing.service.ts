import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { computeStockDelta } from '../inventory/inventory.service';

export const PO_STATUS_FLOW: Record<string, string[]> = {
  DRAFT: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['APPROVED', 'CANCELLED'],
  APPROVED: ['RECEIVED', 'CANCELLED'],
  RECEIVED: [],
  CANCELLED: [],
};

export function assertValidPoTransition(from: string, to: string) {
  const allowed = PO_STATUS_FLOW[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(
      `Cannot move purchase order from ${from} to ${to}. Allowed: ${allowed.join(', ') || 'none'}.`,
    );
  }
}

@Injectable()
export class PurchasingService {
  constructor(private readonly prisma: PrismaService) {}

  async list(propertyId: string, status?: string) {
    return this.prisma.purchaseOrder.findMany({
      where: { propertyId, ...(status ? { status: status as any } : {}) },
      include: { items: true, supplier: true },
      orderBy: { orderedAt: 'desc' },
    });
  }

  async create(propertyId: string, createdByUserId: string, dto: CreatePurchaseOrderDto) {
    const supplier = await this.prisma.supplier.findUnique({ where: { id: dto.supplierId } });
    if (!supplier || supplier.propertyId !== propertyId) {
      throw new NotFoundException('Supplier not found.');
    }
    return this.prisma.purchaseOrder.create({
      data: {
        propertyId,
        supplierId: dto.supplierId,
        expectedDate: dto.expectedDate,
        notes: dto.notes,
        createdByUserId,
        items: { create: dto.items },
      },
      include: { items: true },
    });
  }

  private async getOrder(propertyId: string, orderId: string) {
    const order = await this.prisma.purchaseOrder.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order || order.propertyId !== propertyId) {
      throw new NotFoundException('Purchase order not found.');
    }
    return order;
  }

  async transition(propertyId: string, orderId: string, newStatus: 'SUBMITTED' | 'APPROVED' | 'CANCELLED', approvedByUserId?: string) {
    const order = await this.getOrder(propertyId, orderId);
    assertValidPoTransition(order.status, newStatus);
    return this.prisma.purchaseOrder.update({
      where: { id: orderId },
      data: {
        status: newStatus,
        ...(newStatus === 'APPROVED' ? { approvedByUserId, approvedAt: new Date() } : {}),
      },
    });
  }

  // Goods receipt (section 32): the only place stock is actually
  // incremented for a purchase — approving a PO does NOT touch stock,
  // only receiving the physical goods does, matching the real-world
  // workflow (you don't have the stock until it arrives).
  async receive(propertyId: string, orderId: string, receivedByUserId: string, notes?: string) {
    const order = await this.getOrder(propertyId, orderId);
    assertValidPoTransition(order.status, 'RECEIVED');

    return this.prisma.$transaction(async (tx: any) => {
      await tx.purchaseOrder.update({ where: { id: orderId }, data: { status: 'RECEIVED' } });
      await tx.goodsReceipt.create({ data: { purchaseOrderId: orderId, receivedByUserId, notes } });

      for (const item of order.items) {
        const inventoryItem = await tx.inventoryItem.findUniqueOrThrow({ where: { id: item.inventoryItemId } });
        const delta = computeStockDelta('STOCK_IN', Number(item.quantity));
        await tx.inventoryItem.update({
          where: { id: item.inventoryItemId },
          data: { currentStock: Number(inventoryItem.currentStock) + delta },
        });
        await tx.stockMovement.create({
          data: {
            inventoryItemId: item.inventoryItemId,
            type: 'STOCK_IN',
            quantity: item.quantity,
            reference: `PO-${orderId}`,
            createdByUserId: receivedByUserId,
          },
        });
      }

      return tx.purchaseOrder.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, goodsReceipt: true } });
    });
  }
}
