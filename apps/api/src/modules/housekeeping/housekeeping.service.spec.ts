import { HousekeepingService } from './housekeeping.service';

function makeFakePrisma(task: any, room: any) {
  const roomUpdates: any[] = [];
  const taskUpdates: any[] = [];
  return {
    housekeepingTask: {
      findUnique: jest.fn().mockResolvedValue({ ...task, room }),
      update: jest.fn().mockImplementation(({ data }: any) => {
        taskUpdates.push(data);
        return Promise.resolve({ ...task, ...data });
      }),
    },
    room: {
      findUnique: jest.fn().mockResolvedValue(room),
      update: jest.fn().mockImplementation(({ data }: any) => {
        roomUpdates.push(data);
        room.status = data.status; // mutate so subsequent calls in the same test see it
        return Promise.resolve({ ...room, ...data });
      }),
    },
    $transaction: function (fn: any) {
      return fn(this);
    },
    _roomUpdates: roomUpdates,
    _taskUpdates: taskUpdates,
  } as any;
}

describe('HousekeepingService — task lifecycle drives real room-status transitions', () => {
  it('start(): DIRTY room becomes CLEANING when a PENDING task starts', async () => {
    const task = { id: 't1', propertyId: 'p1', roomId: 'r1', status: 'PENDING' };
    const room = { id: 'r1', status: 'DIRTY' };
    const prisma = makeFakePrisma(task, room);
    const service = new HousekeepingService(prisma);

    await service.start('p1', 't1');

    expect(prisma._roomUpdates).toContainEqual({ status: 'CLEANING' });
    expect(prisma._taskUpdates[0].status).toBe('IN_PROGRESS');
    expect(prisma._taskUpdates[0].startedAt).toBeInstanceOf(Date);
  });

  it('complete(): CLEANING room becomes CLEAN when an IN_PROGRESS task completes', async () => {
    const task = { id: 't1', propertyId: 'p1', roomId: 'r1', status: 'IN_PROGRESS' };
    const room = { id: 'r1', status: 'CLEANING' };
    const prisma = makeFakePrisma(task, room);
    const service = new HousekeepingService(prisma);

    await service.complete('p1', 't1');

    expect(prisma._roomUpdates).toContainEqual({ status: 'CLEAN' });
    expect(prisma._taskUpdates[0].status).toBe('COMPLETED');
  });

  it('verify(): CLEAN room becomes INSPECTED when a COMPLETED task is verified', async () => {
    const task = { id: 't1', propertyId: 'p1', roomId: 'r1', status: 'COMPLETED' };
    const room = { id: 'r1', status: 'CLEAN' };
    const prisma = makeFakePrisma(task, room);
    const service = new HousekeepingService(prisma);

    await service.verify('p1', 't1', 'supervisor-1');

    expect(prisma._roomUpdates).toContainEqual({ status: 'INSPECTED' });
    expect(prisma._taskUpdates[0].status).toBe('VERIFIED');
    expect(prisma._taskUpdates[0].verifiedByUserId).toBe('supervisor-1');
  });

  it('refuses to start a task that is not PENDING', async () => {
    const task = { id: 't1', propertyId: 'p1', roomId: 'r1', status: 'COMPLETED' };
    const room = { id: 'r1', status: 'CLEAN' };
    const prisma = makeFakePrisma(task, room);
    const service = new HousekeepingService(prisma);
    await expect(service.start('p1', 't1')).rejects.toThrow(/cannot start/i);
  });

  it('does not touch room status if the room is not in the expected state (e.g. already AVAILABLE)', async () => {
    // Task says PENDING, but the room was somehow already moved to AVAILABLE
    // by another flow — start() should still transition the task, but must
    // not force an invalid AVAILABLE -> CLEANING jump.
    const task = { id: 't1', propertyId: 'p1', roomId: 'r1', status: 'PENDING' };
    const room = { id: 'r1', status: 'AVAILABLE' };
    const prisma = makeFakePrisma(task, room);
    const service = new HousekeepingService(prisma);

    await service.start('p1', 't1');

    expect(prisma.room.update).not.toHaveBeenCalled();
    expect(prisma._taskUpdates[0].status).toBe('IN_PROGRESS');
  });
});
