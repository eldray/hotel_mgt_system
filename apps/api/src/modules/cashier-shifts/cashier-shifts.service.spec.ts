import { CashierShiftsService } from './cashier-shifts.service';

function makeFakePrisma(shift: any) {
  const tx = {
    $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    cashierShift: {
      findUnique: jest.fn().mockResolvedValue(shift),
      update: jest.fn().mockImplementation(({ data }: any) => ({ ...shift, ...data })),
    },
  };
  return {
    cashierShift: {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockResolvedValue(shift),
      create: jest.fn().mockImplementation(({ data }: any) => ({ id: 'new-shift', status: 'OPEN', ...data })),
    },
    $transaction: jest.fn((work: any) => work(tx)),
    _tx: tx,
  } as any;
}

describe('CashierShiftsService.close (sections 28-29 — cash reconciliation)', () => {
  it('computes expected cash as opening balance + CASH payments only (not card/momo)', async () => {
    const shift = {
      id: 'shift-1',
      propertyId: 'p1',
      status: 'OPEN',
      openingBalance: 500,
      payments: [
        { method: 'CASH', amount: 300 },
        { method: 'CASH', amount: 200 },
        { method: 'CARD', amount: 1000 }, // must be excluded from cash expectation
        { method: 'MOBILE_MONEY', amount: 400 }, // must be excluded too
      ],
    };
    const prisma = makeFakePrisma(shift);
    const service = new CashierShiftsService(prisma);

    // 500 opening + 300 + 200 cash = 1000 expected. Actual matches exactly -> no variance.
    const result = await service.close('p1', 'shift-1', 1000);
    expect(result.closingExpected).toBe(1000);
    expect(result.variance).toBe(0);
    expect(result.paymentsByMethod).toEqual({ CASH: 500, CARD: 1000, MOBILE_MONEY: 400 });
  });

  it('computes a positive variance when actual cash exceeds expected', async () => {
    const shift = {
      id: 'shift-1', propertyId: 'p1', status: 'OPEN', openingBalance: 100,
      payments: [{ method: 'CASH', amount: 200 }],
    };
    const prisma = makeFakePrisma(shift);
    const service = new CashierShiftsService(prisma);
    // expected = 300, actual = 320 -> variance +20
    const result = await service.close('p1', 'shift-1', 320, 'Found extra cash in drawer');
    expect(result.closingExpected).toBe(300);
    expect(result.variance).toBe(20);
  });

  it('computes a negative variance when actual cash is short', async () => {
    const shift = {
      id: 'shift-1', propertyId: 'p1', status: 'OPEN', openingBalance: 100,
      payments: [{ method: 'CASH', amount: 200 }],
    };
    const prisma = makeFakePrisma(shift);
    const service = new CashierShiftsService(prisma);
    const result = await service.close('p1', 'shift-1', 280, 'Till was short');
    expect(result.closingExpected).toBe(300);
    expect(result.variance).toBe(-20);
  });

  it('rejects closing with a nonzero variance and no explanation', async () => {
    const shift = {
      id: 'shift-1', propertyId: 'p1', status: 'OPEN', openingBalance: 100,
      payments: [{ method: 'CASH', amount: 200 }],
    };
    const prisma = makeFakePrisma(shift);
    const service = new CashierShiftsService(prisma);
    await expect(service.close('p1', 'shift-1', 280 /* no reason given */)).rejects.toThrow(/variance/i);
  });

  it('allows closing with an exact match and no reason required', async () => {
    const shift = {
      id: 'shift-1', propertyId: 'p1', status: 'OPEN', openingBalance: 100,
      payments: [{ method: 'CASH', amount: 200 }],
    };
    const prisma = makeFakePrisma(shift);
    const service = new CashierShiftsService(prisma);
    await expect(service.close('p1', 'shift-1', 300)).resolves.toBeDefined();
  });

  it('locks the shift row before reading payments for reconciliation', async () => {
    const shift = {
      id: 'shift-1', propertyId: 'p1', status: 'OPEN', openingBalance: 100,
      payments: [{ method: 'CASH', amount: 50 }],
    };
    const prisma = makeFakePrisma(shift);
    const service = new CashierShiftsService(prisma);

    await service.close('p1', 'shift-1', 150);

    expect(prisma._tx.$queryRawUnsafe).toHaveBeenCalledWith(
      'SELECT id FROM "CashierShift" WHERE id = $1 FOR UPDATE',
      'shift-1',
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('prevents a cashier from closing another cashier\'s shift', async () => {
    const shift = {
      id: 'shift-1', propertyId: 'p1', cashierUserId: 'cashier-owner',
      status: 'OPEN', openingBalance: 100, payments: [],
    };
    const prisma = makeFakePrisma(shift);
    const service = new CashierShiftsService(prisma);

    await expect(
      service.close('p1', 'shift-1', 100, undefined, 'different-cashier', false),
    ).rejects.toThrow(/only close your own/i);
    expect(prisma._tx.cashierShift.update).not.toHaveBeenCalled();
  });

  it('allows a manager override to close another cashier\'s shift', async () => {
    const shift = {
      id: 'shift-1', propertyId: 'p1', cashierUserId: 'cashier-owner',
      status: 'OPEN', openingBalance: 100, payments: [],
    };
    const prisma = makeFakePrisma(shift);
    const service = new CashierShiftsService(prisma);

    await expect(
      service.close('p1', 'shift-1', 100, undefined, 'manager-1', true),
    ).resolves.toBeDefined();
    expect(prisma._tx.cashierShift.update).toHaveBeenCalled();
  });

  it('refuses to close a shift that is already closed', async () => {
    const shift = { id: 'shift-1', propertyId: 'p1', status: 'CLOSED', openingBalance: 100, payments: [] };
    const prisma = makeFakePrisma(shift);
    const service = new CashierShiftsService(prisma);
    await expect(service.close('p1', 'shift-1', 100)).rejects.toThrow(/already closed/i);
  });

  it('refuses to close a shift belonging to a different property', async () => {
    const shift = { id: 'shift-1', propertyId: 'OTHER_PROPERTY', status: 'OPEN', openingBalance: 100, payments: [] };
    const prisma = makeFakePrisma(shift);
    const service = new CashierShiftsService(prisma);
    await expect(service.close('p1', 'shift-1', 100)).rejects.toThrow(/not found/i);
  });
});
