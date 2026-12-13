import { BadRequestException } from '@nestjs/common';
import { ReservationsService } from './reservations.service';

function makePrisma(options?: { roomStatus?: string; roomTypeId?: string; reservationClaimCount?: number; roomClaimCount?: number }) {
  const reservation = {
    id: 'reservation-1',
    propertyId: 'property-1',
    roomTypeId: 'type-1',
    roomId: 'room-1',
    status: 'CONFIRMED',
    checkInDate: new Date('2026-12-20T00:00:00.000Z'),
    checkOutDate: new Date('2026-12-22T00:00:00.000Z'),
    rate: 200,
  };
  const room = {
    id: 'room-1',
    propertyId: 'property-1',
    roomTypeId: options?.roomTypeId ?? 'type-1',
    roomNumber: '101',
    status: options?.roomStatus ?? 'AVAILABLE',
  };
  const tx = {
    reservation: { updateMany: jest.fn().mockResolvedValue({ count: options?.reservationClaimCount ?? 1 }) },
    room: { updateMany: jest.fn().mockResolvedValue({ count: options?.roomClaimCount ?? 1 }) },
    stay: { create: jest.fn().mockResolvedValue({ id: 'stay-1' }) },
    folio: { create: jest.fn().mockResolvedValue({ id: 'folio-1' }) },
    folioItem: { create: jest.fn().mockResolvedValue({ id: 'item-1' }) },
    stayResult: {},
    stayFind: jest.fn().mockResolvedValue({ id: 'stay-1', folio: { items: [] } }),
  };
  tx.stay.findUniqueOrThrow = tx.stayFind;
  const prisma = {
    reservation: { findUnique: jest.fn().mockResolvedValue(reservation) },
    room: { findUnique: jest.fn().mockResolvedValue(room) },
    $transaction: jest.fn((work: any) => work(tx)),
    _tx: tx,
  } as any;
  return prisma;
}

describe('ReservationsService.checkIn safety', () => {
  function serviceFor(prisma: any) {
    return new ReservationsService(prisma, {} as any, {} as any);
  }

  it('checks in only an available room of the reservation room type', async () => {
    const prisma = makePrisma();
    const service = serviceFor(prisma);

    await service.checkIn('property-1', 'reservation-1');

    expect(prisma._tx.reservation.updateMany).toHaveBeenCalledWith({
      where: { id: 'reservation-1', propertyId: 'property-1', status: { in: ['PENDING', 'CONFIRMED'] } },
      data: { status: 'CHECKED_IN', roomId: 'room-1' },
    });
    expect(prisma._tx.room.updateMany).toHaveBeenCalledWith({
      where: { id: 'room-1', propertyId: 'property-1', roomTypeId: 'type-1', status: 'AVAILABLE' },
      data: { status: 'OCCUPIED' },
    });
    expect(prisma._tx.folioItem.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ folioId: 'folio-1', amount: 400 }),
    });
  });

  it.each(['DIRTY', 'CLEANING', 'CLEAN', 'INSPECTED', 'RESERVED', 'OCCUPIED', 'OUT_OF_SERVICE'])(
    'rejects a room in %s status',
    async (roomStatus) => {
      const prisma = makePrisma({ roomStatus });
      const service = serviceFor(prisma);

      await expect(service.checkIn('property-1', 'reservation-1')).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it('rejects a room whose type does not match the reservation', async () => {
    const prisma = makePrisma({ roomTypeId: 'different-type' });
    const service = serviceFor(prisma);

    await expect(service.checkIn('property-1', 'reservation-1')).rejects.toThrow(/does not match/i);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects if another request has already claimed the reservation', async () => {
    const prisma = makePrisma({ reservationClaimCount: 0 });
    const service = serviceFor(prisma);

    await expect(service.checkIn('property-1', 'reservation-1')).rejects.toThrow(/already been checked in/i);
    expect(prisma._tx.room.updateMany).not.toHaveBeenCalled();
    expect(prisma._tx.stay.create).not.toHaveBeenCalled();
  });

  it('rejects if another request has already claimed the room', async () => {
    const prisma = makePrisma({ roomClaimCount: 0 });
    const service = serviceFor(prisma);

    await expect(service.checkIn('property-1', 'reservation-1')).rejects.toThrow(/no longer available/i);
    expect(prisma._tx.stay.create).not.toHaveBeenCalled();
  });
});
