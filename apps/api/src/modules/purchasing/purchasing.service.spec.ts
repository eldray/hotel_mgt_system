import { assertValidPoTransition, PurchasingService } from './purchasing.service';

describe('assertValidPoTransition (section 32 — PO workflow)', () => {
  it('allows the standard flow: DRAFT -> SUBMITTED -> APPROVED -> RECEIVED', () => {
    expect(() => assertValidPoTransition('DRAFT', 'SUBMITTED')).not.toThrow();
    expect(() => assertValidPoTransition('SUBMITTED', 'APPROVED')).not.toThrow();
    expect(() => assertValidPoTransition('APPROVED', 'RECEIVED')).not.toThrow();
  });

  it('allows cancelling from DRAFT, SUBMITTED, or APPROVED', () => {
    expect(() => assertValidPoTransition('DRAFT', 'CANCELLED')).not.toThrow();
    expect(() => assertValidPoTransition('SUBMITTED', 'CANCELLED')).not.toThrow();
    expect(() => assertValidPoTransition('APPROVED', 'CANCELLED')).not.toThrow();
  });

  it('blocks skipping approval: DRAFT -> RECEIVED directly', () => {
    expect(() => assertValidPoTransition('DRAFT', 'RECEIVED')).toThrow();
  });

  it('blocks any transition out of a terminal state (RECEIVED or CANCELLED)', () => {
    expect(() => assertValidPoTransition('RECEIVED', 'CANCELLED')).toThrow();
    expect(() => assertValidPoTransition('CANCELLED', 'DRAFT')).toThrow();
  });
});

describe('PurchasingService.receive — actually increments inventory stock', () => {
  function makeFakePrisma(order: any, itemStocks: Record<string, number>) {
    const updateCalls: any[] = [];
    return {
      purchaseOrder: {
        findUnique: jest.fn().mockResolvedValue(order),
        update: jest.fn().mockResolvedValue({}),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ ...order, status: 'RECEIVED' }),
      },
      goodsReceipt: { create: jest.fn().mockResolvedValue({}) },
      inventoryItem: {
        findUniqueOrThrow: jest.fn().mockImplementation(({ where }: any) =>
          Promise.resolve({ id: where.id, currentStock: itemStocks[where.id] }),
        ),
        update: jest.fn().mockImplementation(({ where, data }: any) => {
          updateCalls.push({ id: where.id, newStock: data.currentStock });
          return Promise.resolve({});
        }),
      },
      stockMovement: { create: jest.fn().mockResolvedValue({}) },
      $transaction: function (fn: any) {
        return fn(this);
      },
      _updateCalls: updateCalls,
    } as any;
  }

  it('increases stock for every line item by its ordered quantity on receipt', async () => {
    const order = {
      id: 'po-1', propertyId: 'p1', status: 'APPROVED',
      items: [
        { inventoryItemId: 'item-A', quantity: 10 },
        { inventoryItemId: 'item-B', quantity: 5 },
      ],
    };
    const prisma = makeFakePrisma(order, { 'item-A': 20, 'item-B': 0 });
    const service = new PurchasingService(prisma);

    await service.receive('p1', 'po-1', 'user-1');

    expect(prisma._updateCalls).toEqual(
      expect.arrayContaining([
        { id: 'item-A', newStock: 30 }, // 20 + 10
        { id: 'item-B', newStock: 5 }, // 0 + 5
      ]),
    );
    expect(prisma.purchaseOrder.update).toHaveBeenCalledWith({
      where: { id: 'po-1' }, data: { status: 'RECEIVED' },
    });
  });

  it('refuses to receive a PO that is not APPROVED', async () => {
    const order = { id: 'po-1', propertyId: 'p1', status: 'DRAFT', items: [] };
    const prisma = makeFakePrisma(order, {});
    const service = new PurchasingService(prisma);
    await expect(service.receive('p1', 'po-1', 'user-1')).rejects.toThrow(/Cannot move purchase order/);
  });

  it('refuses to receive a PO belonging to a different property', async () => {
    const order = { id: 'po-1', propertyId: 'OTHER_PROPERTY', status: 'APPROVED', items: [] };
    const prisma = makeFakePrisma(order, {});
    const service = new PurchasingService(prisma);
    await expect(service.receive('p1', 'po-1', 'user-1')).rejects.toThrow(/not found/i);
  });
});
