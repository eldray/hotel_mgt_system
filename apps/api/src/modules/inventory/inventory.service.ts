import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { CreateInventoryItemDto } from './dto/create-item.dto';
import { RecordStockMovementDto } from './dto/record-movement.dto';

// Only STOCK_IN increases what's on hand. Every other type — including
// ADJUSTMENT — is treated as a downward correction here (e.g. a stock
// count finding less than the system expects, spoilage, damage). An
// upward correction (found MORE than expected) should be recorded as a
// STOCK_IN with a note explaining why, rather than a "negative OUT" —
// keeping `quantity` always a positive magnitude (see the DTO) removes
// an entire class of sign-confusion bugs at the cost of that one
// modeling simplification, which is documented here and in the README.
export function computeStockDelta(type: string, quantity: number): number {
  return type === 'STOCK_IN' ? quantity : -quantity;
}

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(propertyId: string) {
    return this.prisma.inventoryItem.findMany({ where: { propertyId }, orderBy: { name: 'asc' } });
  }

  async lowStock(propertyId: string) {
    // Prisma can't compare two columns of the same row directly in a
    // `where`, so this filters in application code — fine at the scale
    // a single property's inventory list runs at.
    const items = await this.prisma.inventoryItem.findMany({ where: { propertyId } });
    return items.filter((i: any) => Number(i.currentStock) <= Number(i.minStock));
  }

  async create(propertyId: string, dto: CreateInventoryItemDto) {
    return this.prisma.inventoryItem.create({ data: { propertyId, ...dto } });
  }

  async recordMovement(propertyId: string, itemId: string, createdByUserId: string, dto: RecordStockMovementDto) {
    const item = await this.prisma.inventoryItem.findUnique({ where: { id: itemId } });
    if (!item || item.propertyId !== propertyId) {
      throw new NotFoundException('Inventory item not found.');
    }

    const delta = computeStockDelta(dto.type, dto.quantity);
    const newStock = Number(item.currentStock) + delta;
    if (newStock < 0) {
      throw new BadRequestException(
        `This movement would take stock negative (current: ${item.currentStock}, requested: ${dto.type} ${dto.quantity}).`,
      );
    }

    return this.prisma.$transaction(async (tx: any) => {
      await tx.inventoryItem.update({ where: { id: itemId }, data: { currentStock: newStock } });
      return tx.stockMovement.create({
        data: {
          inventoryItemId: itemId,
          type: dto.type,
          quantity: dto.quantity,
          reference: dto.reference,
          notes: dto.notes,
          createdByUserId,
        },
      });
    });
  }
}
