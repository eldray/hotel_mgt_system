import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateGroupBookingDto } from './dto/create-group-booking.dto';

@Controller('properties/:propertyId/group-bookings')
export class GroupBookingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermission('group_bookings.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.prisma.groupBooking.findMany({ where: { propertyId }, orderBy: { arrivalDate: 'desc' } });
  }

  @Post()
  @RequirePermission('group_bookings.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateGroupBookingDto) {
    return this.prisma.groupBooking.create({ data: { propertyId, ...dto } });
  }

  // Individual guest assignment (section 40): every reservation booked
  // under this group, so front desk can see the full roster at a glance.
  @Get(':id/reservations')
  @RequirePermission('group_bookings.view')
  async reservations(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.prisma.reservation.findMany({
      where: { propertyId, groupBookingId: id },
      include: { guest: true, room: true },
    });
  }
}
