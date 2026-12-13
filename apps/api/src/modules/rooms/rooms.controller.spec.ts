import { NotFoundException } from '@nestjs/common';
import { RoomsController } from './rooms.controller';

describe('RoomsController.updateStatus', () => {
  it('scopes room lookup to the property in the route', async () => {
    const room = { id: 'room-1', propertyId: 'property-1', status: 'AVAILABLE' };
    const prisma = {
      room: {
        findFirst: jest.fn().mockResolvedValue(room),
        update: jest.fn().mockResolvedValue({ ...room, status: 'OUT_OF_SERVICE' }),
      },
    };
    const controller = new RoomsController(prisma as any, {} as any);

    await controller.updateStatus('property-1', 'room-1', { status: 'OUT_OF_SERVICE' } as any);

    expect(prisma.room.findFirst).toHaveBeenCalledWith({
      where: { id: 'room-1', propertyId: 'property-1' },
    });
    expect(prisma.room.update).toHaveBeenCalledWith({
      where: { id: 'room-1' },
      data: { status: 'OUT_OF_SERVICE' },
    });
  });

  it('does not update a room belonging to another property', async () => {
    const prisma = {
      room: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
      },
    };
    const controller = new RoomsController(prisma as any, {} as any);

    await expect(
      controller.updateStatus('property-1', 'room-from-property-2', { status: 'OUT_OF_SERVICE' } as any),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.room.update).not.toHaveBeenCalled();
  });
});
