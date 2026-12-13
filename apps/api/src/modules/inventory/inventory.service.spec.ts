import { computeStockDelta, InventoryService } from './inventory.service';

describe('computeStockDelta (section 33 — stock movements)', () => {
  it('STOCK_IN increases stock', () => {
    expect(computeStockDelta('STOCK_IN', 50)).toBe(50);
  });

  it('STOCK_OUT, DAMAGED, EXPIRED, TRANSFER, and ADJUSTMENT all decrease stock', () => {
    expect(computeStockDelta('STOCK_OUT', 10)).toBe(-10);
    expect(computeStockDelta('DAMAGED', 5)).toBe(-5);
    expect(computeStockDelta('EXPIRED', 3)).toBe(-3);
    expect(computeStockDelta('TRANSFER', 7)).toBe(-7);
    expect(computeStockDelta('ADJUSTMENT', 2)).toBe(-2);
  });
});

describe('InventoryService.recordMovement — negative stock prevention', () => {
  function makeFakePrisma(currentStock: number, propertyId = 'p1') {
    return {
      inventoryItem: {
        findUnique: jest.fn().mockResolvedValue({ id: 'item-1', propertyId, currentStock }),
        update: jest.fn().mockResolvedValue({}),
      },
      stockMovement: {
        create: jest.fn().mockImplementation(({ data }: any) => data),
      },
      $transaction: function (fn: any) {
        return fn(this);
      },
    } as any;
  }

  it('allows a STOCK_OUT that leaves stock at exactly zero', async () => {
    const prisma = makeFakePrisma(10);
    const service = new InventoryService(prisma);
    const result = await service.recordMovement('p1', 'item-1', 'user-1', {
      type: 'STOCK_OUT' as any, quantity: 10,
    });
    expect(result.quantity).toBe(10);
    expect(prisma.inventoryItem.update).toHaveBeenCalledWith({
      where: { id: 'item-1' }, data: { currentStock: 0 },
    });
  });

  it('rejects a STOCK_OUT that would take stock negative', async () => {
    const prisma = makeFakePrisma(5);
    const service = new InventoryService(prisma);
    await expect(
      service.recordMovement('p1', 'item-1', 'user-1', { type: 'STOCK_OUT' as any, quantity: 10 }),
    ).rejects.toThrow(/negative/i);
    expect(prisma.inventoryItem.update).not.toHaveBeenCalled();
  });

  it('rejects operating on an item belonging to a different property', async () => {
    const prisma = makeFakePrisma(10, 'OTHER_PROPERTY');
    const service = new InventoryService(prisma);
    await expect(
      service.recordMovement('p1', 'item-1', 'user-1', { type: 'STOCK_IN' as any, quantity: 5 }),
    ).rejects.toThrow(/not found/i);
  });

  it('STOCK_IN correctly increases recorded stock', async () => {
    const prisma = makeFakePrisma(10);
    const service = new InventoryService(prisma);
    await service.recordMovement('p1', 'item-1', 'user-1', { type: 'STOCK_IN' as any, quantity: 25 });
    expect(prisma.inventoryItem.update).toHaveBeenCalledWith({
      where: { id: 'item-1' }, data: { currentStock: 35 },
    });
  });
});
