import { assertValidPosOrderTransition, computeOrderTotal, PosService } from './pos.service';

describe('assertValidPosOrderTransition (section 21 — kitchen flow)', () => {
  it('allows the standard flow: OPEN -> SENT_TO_KITCHEN -> PREPARING -> READY -> SERVED -> BILLED', () => {
    expect(() => assertValidPosOrderTransition('OPEN', 'SENT_TO_KITCHEN')).not.toThrow();
    expect(() => assertValidPosOrderTransition('SENT_TO_KITCHEN', 'PREPARING')).not.toThrow();
    expect(() => assertValidPosOrderTransition('PREPARING', 'READY')).not.toThrow();
    expect(() => assertValidPosOrderTransition('READY', 'SERVED')).not.toThrow();
    expect(() => assertValidPosOrderTransition('SERVED', 'BILLED')).not.toThrow();
  });

  it('allows cancelling before the kitchen has finished, but not after', () => {
    expect(() => assertValidPosOrderTransition('OPEN', 'CANCELLED')).not.toThrow();
    expect(() => assertValidPosOrderTransition('PREPARING', 'CANCELLED')).not.toThrow();
    expect(() => assertValidPosOrderTransition('READY', 'CANCELLED')).toThrow();
    expect(() => assertValidPosOrderTransition('SERVED', 'CANCELLED')).toThrow();
  });

  it('blocks skipping the kitchen entirely: OPEN -> SERVED directly', () => {
    expect(() => assertValidPosOrderTransition('OPEN', 'SERVED')).toThrow();
  });

  it('blocks any transition out of a terminal state (BILLED or CANCELLED)', () => {
    expect(() => assertValidPosOrderTransition('BILLED', 'OPEN')).toThrow();
    expect(() => assertValidPosOrderTransition('CANCELLED', 'OPEN')).toThrow();
  });
});

describe('computeOrderTotal', () => {
  it('sums quantity * unitPrice across all line items', () => {
    const total = computeOrderTotal([
      { quantity: 2, unitPrice: 25.5 },
      { quantity: 1, unitPrice: 40 },
    ]);
    expect(total).toBe(91); // 51 + 40
  });

  it('rounds to 2 decimal places', () => {
    const total = computeOrderTotal([{ quantity: 3, unitPrice: 10.005 }]);
    expect(total).toBe(30.02); // 30.015 rounds to 30.02 (banker's-adjacent, standard round-half-up here)
  });
});

describe('PosService.settle — real room-charge integration', () => {
  function makeFakePrisma(order: any) {
    const posTableUpdates: any[] = [];
    return {
      pOSOrder: {
        findUnique: jest.fn().mockResolvedValue(order),
        update: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ ...order, ...data })),
      },
      pOSTable: {
        update: jest.fn().mockImplementation(({ data }: any) => {
          posTableUpdates.push(data);
          return Promise.resolve({});
        }),
      },
      _posTableUpdates: posTableUpdates,
    } as any;
  }

  it('calls FoliosService.chargeActiveStayByRoom with the correct total when settling via ROOM_CHARGE', async () => {
    const order = {
      id: 'order-12345678', propertyId: 'p1', department: 'RESTAURANT', status: 'SERVED', tableId: 'table-1',
      items: [{ quantity: 2, unitPrice: 30 }], // total = 60
    };
    const prisma = makeFakePrisma(order);
    const fakeFolios = { chargeActiveStayByRoom: jest.fn().mockResolvedValue({}) };
    const service = new PosService(prisma, fakeFolios as any);

    const result = await service.settle('p1', 'order-12345678', { method: 'ROOM_CHARGE' as any, roomId: 'room-9' });

    expect(fakeFolios.chargeActiveStayByRoom).toHaveBeenCalledWith(
      'p1', 'room-9',
      expect.objectContaining({ amount: 60, department: 'restaurant' }),
    );
    expect(result.total).toBe(60);
    // Settling frees the table.
    expect(prisma._posTableUpdates).toContainEqual({ status: 'AVAILABLE' });
  });

  it('does NOT call chargeActiveStayByRoom when settling by CASH', async () => {
    const order = {
      id: 'order-1', propertyId: 'p1', department: 'BAR', status: 'SERVED', tableId: null,
      items: [{ quantity: 1, unitPrice: 25 }],
    };
    const prisma = makeFakePrisma(order);
    const fakeFolios = { chargeActiveStayByRoom: jest.fn() };
    const service = new PosService(prisma, fakeFolios as any);

    await service.settle('p1', 'order-1', { method: 'CASH' as any });

    expect(fakeFolios.chargeActiveStayByRoom).not.toHaveBeenCalled();
  });

  it('refuses to settle an order that has not been SERVED yet', async () => {
    const order = { id: 'order-1', propertyId: 'p1', department: 'BAR', status: 'PREPARING', tableId: null, items: [] };
    const prisma = makeFakePrisma(order);
    const service = new PosService(prisma, {} as any);
    await expect(service.settle('p1', 'order-1', { method: 'CASH' as any })).rejects.toThrow(/Cannot move order/);
  });
});
