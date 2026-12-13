import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { MaintenanceService } from './maintenance.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateMaintenanceTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';

@Controller('properties/:propertyId/maintenance-tickets')
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Get()
  @RequirePermission('maintenance.view')
  async list(@Param('propertyId') propertyId: string, @Query('status') status?: string) {
    return this.maintenance.list(propertyId, status);
  }

  @Post()
  @RequirePermission('maintenance.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateMaintenanceTicketDto, @Req() req: any) {
    return this.maintenance.create(propertyId, req.user.sub, dto);
  }

  @Post(':id/status')
  @RequirePermission('maintenance.edit')
  async updateStatus(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateTicketStatusDto,
  ) {
    return this.maintenance.updateStatus(propertyId, id, dto.status, dto.assignedTechnicianUserId);
  }
}
