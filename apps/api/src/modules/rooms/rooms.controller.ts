import { Body, Controller, Get, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateRoomDto } from './dto/create-room.dto';
import { UpdateRoomStatusDto } from './dto/update-room-status.dto';
import { assertValidManualTransition } from './room-status.rules';
import { PlanLimitsService } from '../plans/plan-limits.service';

@Controller('properties/:propertyId/rooms')
export class RoomsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planLimits: PlanLimitsService,
  ) {}

  @Get()
  @RequirePermission('rooms.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.prisma.room.findMany({
      where: { propertyId },
      include: { roomType: true },
      orderBy: { roomNumber: 'asc' },
    });
  }

  // Room map (section 8): each room card needs status, current guest (if
  // occupied), and checkout date — resolved via the open Stay/Reservation.
  @Get('map')
  @RequirePermission('rooms.view')
  async roomMap(@Param('propertyId') propertyId: string) {
    const rooms = await this.prisma.room.findMany({
      where: { propertyId },
      include: {
        roomType: true,
        stays: {
          where: { actualDeparture: null },
          include: { reservation: { include: { guest: true } } },
          take: 1,
        },
      },
      orderBy: { roomNumber: 'asc' },
    });

    return rooms.map((room: (typeof rooms)[number]) => {
      const activeStay = room.stays[0];
      return {
        id: room.id,
        roomNumber: room.roomNumber,
        floor: room.floor,
        status: room.status,
        roomType: room.roomType.name,
        guestName: activeStay
          ? `${activeStay.reservation.guest.firstName} ${activeStay.reservation.guest.lastName}`
          : null,
        checkOutDate: activeStay?.reservation.checkOutDate ?? null,
      };
    });
  }

  @Post()
  @RequirePermission('rooms.manage')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateRoomDto) {
    await this.planLimits.assertCanAddRoom(propertyId);
    return this.prisma.room.create({ data: { propertyId, ...dto } });
  }

  @Put(':id/status')
  @RequirePermission('housekeeping.edit')
  async updateStatus(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateRoomStatusDto,
  ) {
    const room = await this.prisma.room.findFirst({ where: { id, propertyId } });
    if (!room) throw new NotFoundException('Room not found.');
    assertValidManualTransition(room.status, dto.status);
    return this.prisma.room.update({ where: { id: room.id }, data: { status: dto.status } });
  }
}
