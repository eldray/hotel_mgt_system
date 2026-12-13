import { MaintenanceService } from './maintenance.service';

function makeFakePrisma(room: any) {
  const roomUpdates: any[] = [];
  return {
    room: {
      findUnique: jest.fn().mockResolvedValue(room),
    },
    maintenanceTicket: {
      create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'ticket-1', ...data })),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    $transaction: function (fn: any) {
      // Give the transactional callback its own `tx.room` so updates are
      // captured, while still resolving from the same underlying room record.
      const tx = {
        maintenanceTicket: this.maintenanceTicket,
        room: {
          findUnique: jest.fn().mockResolvedValue(room),
          update: jest.fn().mockImplementation(({ data }: any) => {
            roomUpdates.push(data);
            return Promise.resolve({ ...room, ...data });
          }),
        },
      };
      return fn(tx);
    },
    _roomUpdates: roomUpdates,
  } as any;
}

describe('MaintenanceService.create — optional room blocking', () => {
  it('blocks the room (-> MAINTENANCE) when blockRoom is true and the room is AVAILABLE', async () => {
    const prisma = makeFakePrisma({ id: 'r1', propertyId: 'p1', status: 'AVAILABLE' });
    const service = new MaintenanceService(prisma);

    await service.create('p1', 'reporter-1', {
      roomId: 'r1', issueType: 'AC' as any, description: 'AC not cooling', blockRoom: true,
    });

    expect(prisma._roomUpdates).toContainEqual({ status: 'MAINTENANCE' });
  });

  it('does NOT block a room that is currently OCCUPIED, but still creates the ticket', async () => {
    const prisma = makeFakePrisma({ id: 'r1', propertyId: 'p1', status: 'OCCUPIED' });
    const service = new MaintenanceService(prisma);

    const ticket = await service.create('p1', 'reporter-1', {
      roomId: 'r1', issueType: 'AC' as any, description: 'AC not cooling', blockRoom: true,
    });

    expect(prisma._roomUpdates).toHaveLength(0); // OCCUPIED -> MAINTENANCE is not a valid manual transition
    expect(ticket.id).toBe('ticket-1'); // ticket creation must not be blocked by the failed room transition
  });

  it('does not touch room status at all when blockRoom is false/omitted', async () => {
    const prisma = makeFakePrisma({ id: 'r1', propertyId: 'p1', status: 'AVAILABLE' });
    const service = new MaintenanceService(prisma);

    await service.create('p1', 'reporter-1', {
      roomId: 'r1', issueType: 'TV' as any, description: 'TV remote missing',
    });

    expect(prisma._roomUpdates).toHaveLength(0);
  });

  it('rejects a ticket for a room belonging to a different property', async () => {
    const prisma = makeFakePrisma({ id: 'r1', propertyId: 'OTHER_PROPERTY', status: 'AVAILABLE' });
    const service = new MaintenanceService(prisma);
    await expect(
      service.create('p1', 'reporter-1', { roomId: 'r1', issueType: 'TV' as any, description: 'x' }),
    ).rejects.toThrow(/not found/i);
  });
});
