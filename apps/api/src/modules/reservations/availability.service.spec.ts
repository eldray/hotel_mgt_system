import { AvailabilityService } from './availability.service';

function makeFakePrisma(overlappingCount: number, totalRoomsCount: number) {
  return {
    reservation: { count: jest.fn().mockResolvedValue(overlappingCount) },
    room: { count: jest.fn().mockResolvedValue(totalRoomsCount) },
  } as any;
}

describe('AvailabilityService (sections 10, 73, 74 — double-booking prevention)', () => {
  it('reports available when overlapping reservations are fewer than total rooms of that type', async () => {
    const prisma = makeFakePrisma(1, 2); // 1 of 2 rooms booked for these dates
    const service = new AvailabilityService(prisma);
    const available = await service.isRoomTypeAvailable({
      propertyId: 'p1', roomTypeId: 'rt1', checkInDate: new Date('2026-10-01'), checkOutDate: new Date('2026-10-05'),
    });
    expect(available).toBe(true);
  });

  it('reports NOT available at the boundary — overlapping equals total rooms (fully booked)', async () => {
    const prisma = makeFakePrisma(2, 2); // both rooms booked
    const service = new AvailabilityService(prisma);
    const available = await service.isRoomTypeAvailable({
      propertyId: 'p1', roomTypeId: 'rt1', checkInDate: new Date('2026-10-01'), checkOutDate: new Date('2026-10-05'),
    });
    expect(available).toBe(false);
  });

  it('never reports available when there are zero rooms of that type at all', async () => {
    const prisma = makeFakePrisma(0, 0);
    const service = new AvailabilityService(prisma);
    const available = await service.isRoomTypeAvailable({
      propertyId: 'p1', roomTypeId: 'rt-nonexistent', checkInDate: new Date('2026-10-01'), checkOutDate: new Date('2026-10-05'),
    });
    expect(available).toBe(false); // 0 < 0 is false
  });

  it('a specific room is available only when there are zero overlaps against it', async () => {
    const prisma = makeFakePrisma(0, 5);
    const service = new AvailabilityService(prisma);
    const available = await service.isSpecificRoomAvailable({
      propertyId: 'p1', roomTypeId: 'rt1', roomId: 'room-101',
      checkInDate: new Date('2026-10-01'), checkOutDate: new Date('2026-10-05'),
    });
    expect(available).toBe(true);
  });

  it('a specific room is NOT available if even one overlapping reservation is assigned to it', async () => {
    const prisma = makeFakePrisma(1, 5);
    const service = new AvailabilityService(prisma);
    const available = await service.isSpecificRoomAvailable({
      propertyId: 'p1', roomTypeId: 'rt1', roomId: 'room-101',
      checkInDate: new Date('2026-10-01'), checkOutDate: new Date('2026-10-05'),
    });
    expect(available).toBe(false);
  });

  it('passes the exclude-reservation-id through, so editing a reservation does not conflict with itself', async () => {
    const prisma = makeFakePrisma(0, 2);
    const service = new AvailabilityService(prisma);
    await service.countOverlappingReservations({
      propertyId: 'p1', roomTypeId: 'rt1',
      checkInDate: new Date('2026-10-01'), checkOutDate: new Date('2026-10-05'),
      excludeReservationId: 'res-being-edited',
    });
    const callArgs = (prisma.reservation.count as jest.Mock).mock.calls[0][0];
    expect(callArgs.where.id).toEqual({ not: 'res-being-edited' });
  });

  it('only counts PENDING, CONFIRMED, and CHECKED_IN as inventory-holding statuses', async () => {
    const prisma = makeFakePrisma(0, 2);
    const service = new AvailabilityService(prisma);
    await service.countOverlappingReservations({
      propertyId: 'p1', roomTypeId: 'rt1',
      checkInDate: new Date('2026-10-01'), checkOutDate: new Date('2026-10-05'),
    });
    const callArgs = (prisma.reservation.count as jest.Mock).mock.calls[0][0];
    expect(callArgs.where.status).toEqual({ in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] });
  });

  it('uses the correct half-open interval comparison operators (checkIn < newCheckOut AND checkOut > newCheckIn)', async () => {
    const prisma = makeFakePrisma(0, 2);
    const service = new AvailabilityService(prisma);
    const checkIn = new Date('2026-10-03');
    const checkOut = new Date('2026-10-04');
    await service.countOverlappingReservations({
      propertyId: 'p1', roomTypeId: 'rt1', checkInDate: checkIn, checkOutDate: checkOut,
    });
    const callArgs = (prisma.reservation.count as jest.Mock).mock.calls[0][0];
    expect(callArgs.where.checkInDate).toEqual({ lt: checkOut });
    expect(callArgs.where.checkOutDate).toEqual({ gt: checkIn });
  });
});
