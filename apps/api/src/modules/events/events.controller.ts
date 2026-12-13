import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateEventDto } from './dto/create-event.dto';

@Controller('properties/:propertyId/events')
export class EventsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermission('events.view')
  async list(@Param('propertyId') propertyId: string, @Query('status') status?: string) {
    return this.prisma.event.findMany({
      where: { propertyId, ...(status ? { status: status as any } : {}) },
      orderBy: { eventDate: 'asc' },
    });
  }

  @Post()
  @RequirePermission('events.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateEventDto) {
    return this.prisma.event.create({ data: { propertyId, ...dto } });
  }
}
