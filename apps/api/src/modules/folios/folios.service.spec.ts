import { computeBalance, FoliosService } from './folios.service';

describe('FoliosService.chargeActiveStayByRoom (section 22 — charge to room)', () => {
  function makeFakePrisma(room: any, activeStay: any) {
    const tx = {
      $queryRawUnsafe: jest.fn().mockResolvedValue([]),
      folio: { findUnique: jest.fn().mockResolvedValue(activeStay?.folio ?? null) },
      folioItem: { create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve(data)) },
    };
    return {
      room: { findUnique: jest.fn().mockResolvedValue(room) },
      stay: { findFirst: jest.fn().mockResolvedValue(activeStay) },
      $transaction: jest.fn((work: any) => work(tx)),
      _tx: tx,
    } as any;
  }

  it('posts a SERVICE line item to the currently checked-in guest\'s open folio', async () => {
    const prisma = makeFakePrisma(
      { id: 'room-1', propertyId: 'p1' },
      { id: 'stay-1', folio: { id: 'folio-1', status: 'OPEN' } },
    );
    const service = new FoliosService(prisma, {} as any);

    const item = await service.chargeActiveStayByRoom('p1', 'room-1', {
      description: 'Restaurant order', amount: 75, department: 'restaurant',
    });

    expect(item).toEqual({
      folioId: 'folio-1', type: 'SERVICE', description: 'Restaurant order', amount: 75, department: 'restaurant',
    });
  });

  it('refuses to charge a room with no guest currently checked in', async () => {
    const prisma = makeFakePrisma({ id: 'room-1', propertyId: 'p1' }, null);
    const service = new FoliosService(prisma, {} as any);
    await expect(
      service.chargeActiveStayByRoom('p1', 'room-1', { description: 'x', amount: 10 }),
    ).rejects.toThrow(/no guest is currently checked in/i);
  });

  it('refuses to charge a closed folio', async () => {
    const prisma = makeFakePrisma(
      { id: 'room-1', propertyId: 'p1' },
      { id: 'stay-1', folio: { id: 'folio-1', status: 'CLOSED' } },
    );
    const service = new FoliosService(prisma, {} as any);
    await expect(
      service.chargeActiveStayByRoom('p1', 'room-1', { description: 'x', amount: 10 }),
    ).rejects.toThrow(/closed folio/i);
  });

  it('locks the folio and rechecks that it remains open before adding a room charge', async () => {
    const prisma = makeFakePrisma(
      { id: 'room-1', propertyId: 'p1' },
      { id: 'stay-1', folio: { id: 'folio-1', status: 'OPEN' } },
    );
    const service = new FoliosService(prisma, {} as any);

    await service.chargeActiveStayByRoom('p1', 'room-1', {
      description: 'Restaurant order', amount: 75,
    });

    expect(prisma._tx.$queryRawUnsafe).toHaveBeenCalledWith(
      'SELECT id FROM "Folio" WHERE id = $1 FOR UPDATE',
      'folio-1',
    );
    expect(prisma._tx.folioItem.create).toHaveBeenCalled();
  });

  it('refuses to charge a room belonging to a different property', async () => {
    const prisma = makeFakePrisma({ id: 'room-1', propertyId: 'OTHER_PROPERTY' }, null);
    const service = new FoliosService(prisma, {} as any);
    await expect(
      service.chargeActiveStayByRoom('p1', 'room-1', { description: 'x', amount: 10 }),
    ).rejects.toThrow(/room not found/i);
  });
});

describe('computeBalance (section 15 — folio balance)', () => {
  it('charges (room + tax + service + adjustment) minus payments = balance owed', () => {
    const folio = {
      items: [
        { type: 'ROOM_CHARGE', amount: 1000 },
        { type: 'TAX', amount: 150 },
        { type: 'SERVICE', amount: 50 },
      ],
      payments: [{ amount: 500 }],
    };
    // 1000 + 150 + 50 - 500 = 700
    expect(computeBalance(folio)).toBe(700);
  });

  it('discounts and refunds reduce the balance', () => {
    const folio = {
      items: [
        { type: 'ROOM_CHARGE', amount: 1000 },
        { type: 'DISCOUNT', amount: 100 },
        { type: 'REFUND', amount: 50 },
      ],
      payments: [],
    };
    // 1000 - 100 - 50 = 850
    expect(computeBalance(folio)).toBe(850);
  });

  it('fully paid folio has a zero balance', () => {
    const folio = {
      items: [{ type: 'ROOM_CHARGE', amount: 500 }],
      payments: [{ amount: 500 }],
    };
    expect(computeBalance(folio)).toBe(0);
  });

  it('overpayment produces a negative balance (credit owed to guest)', () => {
    const folio = {
      items: [{ type: 'ROOM_CHARGE', amount: 500 }],
      payments: [{ amount: 600 }],
    };
    expect(computeBalance(folio)).toBe(-100);
  });

  it('rounds to 2 decimal places to avoid floating-point artifacts', () => {
    const folio = {
      items: [
        { type: 'ROOM_CHARGE', amount: 100.1 },
        { type: 'TAX', amount: 0.2 },
      ],
      payments: [],
    };
    // Naive floating point would give 100.30000000000001
    expect(computeBalance(folio)).toBe(100.3);
  });

  it('excludes voided charges and credits from the balance', () => {
    const folio = {
      items: [
        { type: 'ROOM_CHARGE', amount: 500, voidedAt: null },
        { type: 'ROOM_CHARGE', amount: 300, voidedAt: new Date() },
        { type: 'DISCOUNT', amount: 50, voidedAt: new Date() },
      ],
      payments: [],
    };
    expect(computeBalance(folio)).toBe(500);
  });

  it('ignores unknown/void-like item types that are neither charge nor credit', () => {
    const folio = {
      items: [
        { type: 'ROOM_CHARGE', amount: 500 },
        { type: 'SOMETHING_UNRECOGNIZED', amount: 9999 },
      ],
      payments: [],
    };
    expect(computeBalance(folio)).toBe(500);
  });
});
