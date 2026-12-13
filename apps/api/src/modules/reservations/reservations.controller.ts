import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { ReservationsService } from './reservations.service';
import { AvailabilityService } from './availability.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { CheckInDto } from './dto/check-in.dto';

@Controller('properties/:propertyId/reservations')
export class ReservationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reservations: ReservationsService,
    private readonly availability: AvailabilityService,
  ) {}

  @Get()
  @RequirePermission('reservations.view')
  async list(@Param('propertyId') propertyId: string, @Query('status') status?: string) {
    return this.prisma.reservation.findMany({
      where: { propertyId, ...(status ? { status: status as any } : {}) },
      include: { guest: true, roomType: true, room: true },
      orderBy: { checkInDate: 'asc' },
    });
  }

  // Powers the availability check the spec requires before confirming a
  // booking (section 10) and the drag-and-drop calendar's "can I move this
  // reservation here" check.
  @Get('availability')
  @RequirePermission('availability.view')
  async checkAvailability(
    @Param('propertyId') propertyId: string,
    @Query('roomTypeId') roomTypeId: string,
    @Query('checkIn') checkIn: string,
    @Query('checkOut') checkOut: string,
  ) {
    const available = await this.availability.isRoomTypeAvailable({
      propertyId,
      roomTypeId,
      checkInDate: new Date(checkIn),
      checkOutDate: new Date(checkOut),
    });
    return { available };
  }

  @Post()
  @RequirePermission('reservations.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateReservationDto) {
    return this.reservations.create(propertyId, dto);
  }

  @Post(':id/check-in')
  @RequirePermission('checkin.create')
  async checkIn(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: CheckInDto,
  ) {
    return this.reservations.checkIn(propertyId, id, dto.roomId);
  }
}
