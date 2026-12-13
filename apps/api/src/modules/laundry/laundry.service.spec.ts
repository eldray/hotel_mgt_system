import { assertValidLaundryTransition, LaundryService } from './laundry.service';

describe('assertValidLaundryTransition (section 24 — laundry status graph)', () => {
  it('allows the full flow: RECEIVED -> WASHING -> DRYING -> IRONING -> READY -> DELIVERED', () => {
    expect(() => assertValidLaundryTransition('RECEIVED', 'WASHING')).not.toThrow();
    expect(() => assertValidLaundryTransition('WASHING', 'DRYING')).not.toThrow();
    expect(() => assertValidLaundryTransition('DRYING', 'IRONING')).not.toThrow();
    expect(() => assertValidLaundryTransition('IRONING', 'READY')).not.toThrow();
    expect(() => assertValidLaundryTransition('READY', 'DELIVERED')).not.toThrow();
  });

  it('allows skipping steps a given item does not need (dry-clean skips washing/drying)', () => {
    expect(() => assertValidLaundryTransition('RECEIVED', 'READY')).not.toThrow();
    expect(() => assertValidLaundryTransition('WASHING', 'READY')).not.toThrow();
    expect(() => assertValidLaundryTransition('DRYING', 'READY')).not.toThrow();
  });

  it('blocks delivering before the item is READY', () => {
    expect(() => assertValidLaundryTransition('WASHING', 'DELIVERED')).toThrow();
    expect(() => assertValidLaundryTransition('RECEIVED', 'DELIVERED')).toThrow();
  });

  it('blocks any transition out of DELIVERED (terminal)', () => {
    expect(() => assertValidLaundryTransition('DELIVERED', 'RECEIVED')).toThrow();
  });
});

describe('LaundryService.deliver — real room-charge integration', () => {
  function makeFakePrisma(order: any) {
    return {
      laundryOrder: {
        findUnique: jest.fn().mockResolvedValue(order),
        update: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ ...order, ...data })),
      },
    } as any;
  }

  it('charges the room with the laundry price when chargeToRoom is true', async () => {
    const order = { id: 'l1', propertyId: 'p1', roomId: 'room-1', status: 'READY', itemDescription: '3 shirts', price: 45 };
    const prisma = makeFakePrisma(order);
    const fakeFolios = { chargeActiveStayByRoom: jest.fn().mockResolvedValue({}) };
    const service = new LaundryService(prisma, fakeFolios as any);

    const result = await service.deliver('p1', 'l1', true);

    expect(fakeFolios.chargeActiveStayByRoom).toHaveBeenCalledWith(
      'p1', 'room-1',
      expect.objectContaining({ amount: 45, department: 'laundry' }),
    );
    expect(result.chargedToRoom).toBe(true);
    expect(result.status).toBe('DELIVERED');
  });

  it('does not charge the room when chargeToRoom is false/omitted', async () => {
    const order = { id: 'l1', propertyId: 'p1', roomId: 'room-1', status: 'READY', itemDescription: 'x', price: 45 };
    const prisma = makeFakePrisma(order);
    const fakeFolios = { chargeActiveStayByRoom: jest.fn() };
    const service = new LaundryService(prisma, fakeFolios as any);

    await service.deliver('p1', 'l1', false);

    expect(fakeFolios.chargeActiveStayByRoom).not.toHaveBeenCalled();
  });

  it('refuses to deliver an order that is not yet READY', async () => {
    const order = { id: 'l1', propertyId: 'p1', roomId: 'room-1', status: 'WASHING', itemDescription: 'x', price: 45 };
    const prisma = makeFakePrisma(order);
    const service = new LaundryService(prisma, {} as any);
    await expect(service.deliver('p1', 'l1', false)).rejects.toThrow(/Cannot move laundry order/);
  });
});
