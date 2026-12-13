import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { HousekeepingService } from './housekeeping.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateHousekeepingTaskDto } from './dto/create-task.dto';

@Controller('properties/:propertyId/housekeeping-tasks')
export class HousekeepingController {
  constructor(private readonly housekeeping: HousekeepingService) {}

  @Get()
  @RequirePermission('housekeeping.view')
  async list(@Param('propertyId') propertyId: string, @Query('status') status?: string) {
    return this.housekeeping.list(propertyId, status);
  }

  @Post()
  @RequirePermission('housekeeping.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateHousekeepingTaskDto) {
    return this.housekeeping.create(propertyId, dto);
  }

  @Post(':id/start')
  @RequirePermission('housekeeping.edit')
  async start(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.housekeeping.start(propertyId, id);
  }

  @Post(':id/complete')
  @RequirePermission('housekeeping.edit')
  async complete(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.housekeeping.complete(propertyId, id);
  }

  @Post(':id/verify')
  @RequirePermission('housekeeping.manage')
  async verify(@Param('propertyId') propertyId: string, @Param('id') id: string, @Req() req: any) {
    return this.housekeeping.verify(propertyId, id, req.user.sub);
  }
}
