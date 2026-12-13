import { BadRequestException } from '@nestjs/common';
import { FoliosService } from './folios.service';

function makePrisma(options?: { folioStatus?: string; shiftStatus?: string; shiftPropertyId?: string }) {
  const stay = {
    id: 'stay-1',
    roomId: 'room-1',
    reservationId: 'reservation-1',
    room: { propertyId: 'property-1' },
    reservation: {},
    folio: { id: 'folio-1', status: options?.folioStatus ?? 'OPEN', items: [], payments: [] },
  };
  const tx = {
    $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    folio: { findUnique: jest.fn().mockResolvedValue({ id: 'folio-1', status: options?.folioStatus ?? 'OPEN' }) },
    cashierShift: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'shift-1',
        propertyId: options?.shiftPropertyId ?? 'property-1',
        status: options?.shiftStatus ?? 'OPEN',
      }),
    },
    payment: { create: jest.fn().mockResolvedValue({ id: 'payment-1' }) },
    folioItem: { create: jest.fn().mockResolvedValue({ id: 'item-1' }) },
  };
  const prisma = {
    stay: { findUnique: jest.fn().mockResolvedValue(stay) },
    $transaction: jest.fn((work: any) => work(tx)),
    _tx: tx,
  } as any;
  return prisma;
}

describe('FoliosService.recordPayment concurrency safeguards', () => {
  const dto = { amount: 125, method: 'CASH', cashierShiftId: 'shift-1' } as any;

  it('locks and rechecks the folio before adding a charge', async () => {
    const prisma = makePrisma();
    const service = new FoliosService(prisma, {} as any);
    const dto = { type: 'SERVICE', description: 'Laundry', amount: 45 } as any;

    await service.addItem('property-1', 'stay-1', dto);

    expect(prisma._tx.$queryRawUnsafe).toHaveBeenCalledWith(
      'SELECT id FROM "Folio" WHERE id = $1 FOR UPDATE',
      'folio-1',
    );
    expect(prisma._tx.folioItem.create).toHaveBeenCalledWith({
      data: { folioId: 'folio-1', ...dto },
    });
  });

  it('rejects adding a charge after the folio has closed', async () => {
    const prisma = makePrisma({ folioStatus: 'CLOSED' });
    const service = new FoliosService(prisma, {} as any);

    await expect(service.addItem('property-1', 'stay-1', {
      type: 'SERVICE', description: 'Laundry', amount: 45,
    } as any)).rejects.toThrow(/closed folio/i);
    expect(prisma._tx.folioItem.create).not.toHaveBeenCalled();
  });

  it('locks the folio and cashier shift before recording the payment', async () => {
    const prisma = makePrisma();
    const service = new FoliosService(prisma, {} as any);

    await service.recordPayment('property-1', 'stay-1', dto);

    expect(prisma._tx.$queryRawUnsafe).toHaveBeenNthCalledWith(
      1, 'SELECT id FROM "Folio" WHERE id = $1 FOR UPDATE', 'folio-1',
    );
    expect(prisma._tx.$queryRawUnsafe).toHaveBeenNthCalledWith(
      2, 'SELECT id FROM "CashierShift" WHERE id = $1 FOR UPDATE', 'shift-1',
    );
    expect(prisma._tx.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        folioId: 'folio-1',
        amount: 125,
        method: 'CASH',
        cashierShiftId: 'shift-1',
      }),
    });
  });

  it('rejects payments when the folio has been closed', async () => {
    const prisma = makePrisma({ folioStatus: 'CLOSED' });
    const service = new FoliosService(prisma, {} as any);

    await expect(service.recordPayment('property-1', 'stay-1', dto))
      .rejects.toThrow(BadRequestException);
    expect(prisma._tx.payment.create).not.toHaveBeenCalled();
  });

  it('rejects payments when the cashier shift is closed', async () => {
    const prisma = makePrisma({ shiftStatus: 'CLOSED' });
    const service = new FoliosService(prisma, {} as any);

    await expect(service.recordPayment('property-1', 'stay-1', dto))
      .rejects.toThrow(/closed cashier shift/i);
    expect(prisma._tx.payment.create).not.toHaveBeenCalled();
  });

  it('rejects a cashier shift belonging to another property', async () => {
    const prisma = makePrisma({ shiftPropertyId: 'other-property' });
    const service = new FoliosService(prisma, {} as any);

    await expect(service.recordPayment('property-1', 'stay-1', dto))
      .rejects.toThrow(/cashier shift not found/i);
    expect(prisma._tx.payment.create).not.toHaveBeenCalled();
  });
});
