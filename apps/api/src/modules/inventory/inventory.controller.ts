import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator';
import { CreateInventoryItemDto } from './dto/create-item.dto';
import { RecordStockMovementDto } from './dto/record-movement.dto';

@Controller('properties/:propertyId/inventory-items')
@RequiresPlanFeature('inventory') // Professional+ only (section 54)
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get()
  @RequirePermission('inventory.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.inventory.list(propertyId);
  }

  @Get('low-stock')
  @RequirePermission('inventory.view')
  async lowStock(@Param('propertyId') propertyId: string) {
    return this.inventory.lowStock(propertyId);
  }

  @Post()
  @RequirePermission('inventory.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreateInventoryItemDto) {
    return this.inventory.create(propertyId, dto);
  }

  @Post(':id/movements')
  @RequirePermission('inventory.manage')
  async recordMovement(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: RecordStockMovementDto,
    @Req() req: any,
  ) {
    return this.inventory.recordMovement(propertyId, id, req.user.sub, dto);
  }
}
