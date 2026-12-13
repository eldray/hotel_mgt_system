import { ReservationsService } from './reservations.service';

function makeFakePrisma(overlapCount = 0, roomCount = 2) {
  const tx = {
    $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    room: {
      count: jest.fn().mockResolvedValue(roomCount),
      findFirst: jest.fn().mockResolvedValue({ id: 'room-1', propertyId: 'p1', roomTypeId: 'rt-1' }),
    },
    reservation: {
      count: jest.fn().mockResolvedValue(overlapCount),
      create: jest.fn().mockResolvedValue({
        id: 'res-1',
        confirmationNumber: 'RES-20261001-ABC123',
      }),
    },
  };
  return {
    reservation: { create: tx.reservation.create },
    $transaction: jest.fn((work: any) => work(tx)),
    _tx: tx,
  } as any;
}

describe('ReservationsService.create — real notification integration (section 44)', () => {
  it('fires a BOOKING_CONFIRMATION notification referencing the new reservation', async () => {
    const fakeAvailability = { isRoomTypeAvailable: jest.fn().mockResolvedValue(true) };
    const fakeNotifications = { notify: jest.fn().mockResolvedValue({}) };
    const fakePrisma = makeFakePrisma();
    const service = new ReservationsService(fakePrisma as any, fakeAvailability as any, fakeNotifications as any);

    await service.create('p1', {
      guestId: 'guest-1',
      roomTypeId: 'rt-1',
      checkInDate: new Date('2026-10-01'),
      checkOutDate: new Date('2026-10-03'),
      rate: 300,
    } as any);

    expect(fakeNotifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        propertyId: 'p1',
        type: 'BOOKING_CONFIRMATION',
        relatedId: 'res-1',
      }),
    );
    // The message should actually reference the real confirmation number,
    // not a placeholder — proves the notification is built from the
    // reservation that was actually created, not from the input DTO alone.
    expect(fakeNotifications.notify.mock.calls[0][0].message).toContain('RES-20261001-ABC123');
  });

  it('takes an inventory advisory lock and rechecks capacity inside the transaction', async () => {
    const fakeAvailability = { isRoomTypeAvailable: jest.fn().mockResolvedValue(true) };
    const fakeNotifications = { notify: jest.fn().mockResolvedValue({}) };
    const fakePrisma = makeFakePrisma(1, 1);
    const service = new ReservationsService(fakePrisma, fakeAvailability as any, fakeNotifications as any);

    await expect(service.create('p1', {
      guestId: 'guest-1',
      roomTypeId: 'rt-1',
      checkInDate: new Date('2026-10-01'),
      checkOutDate: new Date('2026-10-03'),
      rate: 300,
    } as any)).rejects.toThrow(/no rooms of this type/i);

    expect(fakePrisma._tx.$queryRawUnsafe).toHaveBeenCalledWith(
      'SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))',
      'p1',
      'rt-1',
    );
    expect(fakePrisma._tx.reservation.create).not.toHaveBeenCalled();
    expect(fakeNotifications.notify).not.toHaveBeenCalled();
  });

  it('counts unassigned bookings against total inventory when a specific room is requested', async () => {
    const fakeAvailability = { isSpecificRoomAvailable: jest.fn().mockResolvedValue(true) };
    const fakeNotifications = { notify: jest.fn() };
    const fakePrisma = makeFakePrisma(0, 1);
    fakePrisma._tx.reservation.count
      .mockResolvedValueOnce(1) // one overlapping unassigned booking consumes the only room
      .mockResolvedValueOnce(0); // no booking is assigned to the requested room
    const service = new ReservationsService(fakePrisma, fakeAvailability as any, fakeNotifications as any);

    await expect(service.create('p1', {
      guestId: 'guest-1',
      roomTypeId: 'rt-1',
      roomId: 'room-1',
      checkInDate: new Date('2026-10-01'),
      checkOutDate: new Date('2026-10-03'),
      rate: 300,
    } as any)).rejects.toThrow(/no longer available/i);

    expect(fakePrisma._tx.reservation.create).not.toHaveBeenCalled();
  });

  it('rejects a specifically assigned room outside the property or room type', async () => {
    const fakeAvailability = { isSpecificRoomAvailable: jest.fn().mockResolvedValue(true) };
    const fakeNotifications = { notify: jest.fn() };
    const fakePrisma = makeFakePrisma();
    fakePrisma._tx.room.findFirst.mockResolvedValue(null);
    const service = new ReservationsService(fakePrisma, fakeAvailability as any, fakeNotifications as any);

    await expect(service.create('p1', {
      guestId: 'guest-1',
      roomTypeId: 'rt-1',
      roomId: 'room-from-another-property',
      checkInDate: new Date('2026-10-01'),
      checkOutDate: new Date('2026-10-03'),
      rate: 300,
    } as any)).rejects.toThrow(/does not belong to this property/i);

    expect(fakePrisma._tx.reservation.create).not.toHaveBeenCalled();
    expect(fakeNotifications.notify).not.toHaveBeenCalled();
  });

  it('does not create a reservation at all if the room type is unavailable (and therefore never notifies)', async () => {
    const fakeAvailability = { isRoomTypeAvailable: jest.fn().mockResolvedValue(false) };
    const fakeNotifications = { notify: jest.fn() };
    const fakePrisma = { reservation: { create: jest.fn() } };
    const service = new ReservationsService(fakePrisma as any, fakeAvailability as any, fakeNotifications as any);

    await expect(
      service.create('p1', {
        guestId: 'guest-1', roomTypeId: 'rt-1',
        checkInDate: new Date('2026-10-01'), checkOutDate: new Date('2026-10-03'), rate: 300,
      } as any),
    ).rejects.toThrow(/no rooms of this type/i);

    expect(fakePrisma.reservation.create).not.toHaveBeenCalled();
    expect(fakeNotifications.notify).not.toHaveBeenCalled();
  });
});
