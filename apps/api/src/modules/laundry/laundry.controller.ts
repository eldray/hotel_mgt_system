import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { LaundryService } from './laundry.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateLaundryOrderDto } from './dto/create-laundry-order.dto';
import { UpdateLaundryStatusDto, DeliverLaundryDto } from './dto/update-status.dto';

@Controller('properties/:propertyId/laundry-orders')
export class LaundryController {
  constructor(private readonly laundry: LaundryService) {}

  @Get()
  @RequirePermission('housekeeping.view')
  async list(@Param('propertyId') propertyId: string, @Query('status') status?: string) {
    return this.laundry.list(propertyId, status);
  }

  @Post()
  @RequirePermission('housekeeping.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateLaundryOrderDto) {
    return this.laundry.create(propertyId, dto);
  }

  @Post(':id/status')
  @RequirePermission('housekeeping.edit')
  async updateStatus(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateLaundryStatusDto,
  ) {
    return this.laundry.updateStatus(propertyId, id, dto.status);
  }

  @Post(':id/deliver')
  @RequirePermission('housekeeping.edit')
  async deliver(@Param('propertyId') propertyId: string, @Param('id') id: string, @Body() dto: DeliverLaundryDto) {
    return this.laundry.deliver(propertyId, id, dto.chargeToRoom);
  }
}
