import { BadRequestException } from '@nestjs/common';
import { FoliosService } from './folios.service';

function makePrisma(currentFolioStatus = 'OPEN') {
  const initialStay = {
    id: 'stay-1',
    roomId: 'room-1',
    reservationId: 'reservation-1',
    actualDeparture: null,
    room: { propertyId: 'property-1' },
    reservation: {},
    folio: { id: 'folio-1', status: 'OPEN', items: [], payments: [] },
  };
  const currentFolio = {
    id: 'folio-1',
    status: currentFolioStatus,
    items: [
      { type: 'ROOM_CHARGE', amount: 600, voidedAt: null },
      { type: 'ROOM_CHARGE', amount: 200, voidedAt: new Date() },
    ],
    payments: [{ amount: 100 }],
  };
  const tx = {
    $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    folio: {
      findUnique: jest.fn().mockResolvedValue(currentFolio),
      update: jest.fn().mockResolvedValue({ id: 'folio-1', status: 'CLOSED' }),
    },
    stay: { update: jest.fn().mockResolvedValue({}) },
    room: { update: jest.fn().mockResolvedValue({}) },
    reservation: { update: jest.fn().mockResolvedValue({}) },
  };
  const invoicing = { createInvoiceFromFolio: jest.fn().mockResolvedValue({ id: 'invoice-1' }) };
  const prisma = {
    stay: { findUnique: jest.fn().mockResolvedValue(initialStay) },
    $transaction: jest.fn((work: any) => work(tx)),
    _tx: tx,
    _invoicing: invoicing,
  } as any;
  return { prisma, invoicing };
}

describe('FoliosService.checkOut concurrency and ledger correctness', () => {
  it('locks the folio and builds the invoice from the current non-stale ledger', async () => {
    const { prisma, invoicing } = makePrisma();
    const service = new FoliosService(prisma, invoicing as any);

    const result = await service.checkOut('property-1', 'stay-1');

    expect(prisma._tx.$queryRawUnsafe).toHaveBeenCalledWith(
      'SELECT id FROM "Folio" WHERE id = $1 FOR UPDATE',
      'folio-1',
    );
    expect(invoicing.createInvoiceFromFolio).toHaveBeenCalledWith(
      prisma._tx,
      expect.objectContaining({
        propertyId: 'property-1',
        folioId: 'folio-1',
        items: expect.arrayContaining([
          expect.objectContaining({ amount: 600, voidedAt: null }),
          expect.objectContaining({ amount: 200 }),
        ]),
        amountPaid: 100,
      }),
    );
    expect(result.outstandingBalance).toBe(500);
    expect(prisma._tx.folio.update).toHaveBeenCalledWith({
      where: { id: 'folio-1' }, data: { status: 'CLOSED' },
    });
  });

  it('refuses checkout if another request already closed the folio', async () => {
    const { prisma, invoicing } = makePrisma('CLOSED');
    const service = new FoliosService(prisma, invoicing as any);

    await expect(service.checkOut('property-1', 'stay-1')).rejects.toThrow(BadRequestException);
    expect(prisma._tx.stay.update).not.toHaveBeenCalled();
    expect(invoicing.createInvoiceFromFolio).not.toHaveBeenCalled();
  });
});
