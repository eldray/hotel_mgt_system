import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateRoomTypeDto } from './dto/create-room-type.dto';

@Controller('properties/:propertyId/room-types')
export class RoomTypesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermission('rooms.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.prisma.roomType.findMany({ where: { propertyId }, orderBy: { name: 'asc' } });
  }

  @Post()
  @RequirePermission('rooms.manage')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateRoomTypeDto) {
    return this.prisma.roomType.create({ data: { propertyId, ...dto } });
  }
}
