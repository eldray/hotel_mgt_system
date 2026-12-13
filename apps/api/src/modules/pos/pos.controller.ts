import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { PosService } from './pos.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator';
import { CreateMenuItemDto } from './dto/create-menu-item.dto';
import { CreateTableDto } from './dto/create-table.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { SettleOrderDto } from './dto/settle-order.dto';

@Controller('properties/:propertyId')
@RequiresPlanFeature('pos') // Professional+ only (section 54)
export class PosController {
  constructor(private readonly pos: PosService) {}

  @Get('menu-items')
  @RequirePermission('pos.view')
  async listMenu(@Param('propertyId') propertyId: string, @Query('department') department?: string) {
    return this.pos.listMenu(propertyId, department);
  }

  @Post('menu-items')
  @RequirePermission('pos.manage')
  async createMenuItem(@Param('propertyId') propertyId: string, @Body() dto: CreateMenuItemDto) {
    return this.pos.createMenuItem(propertyId, dto);
  }

  @Get('pos-tables')
  @RequirePermission('pos.view')
  async listTables(@Param('propertyId') propertyId: string, @Query('department') department?: string) {
    return this.pos.listTables(propertyId, department);
  }

  @Post('pos-tables')
  @RequirePermission('pos.manage')
  async createTable(@Param('propertyId') propertyId: string, @Body() dto: CreateTableDto) {
    return this.pos.createTable(propertyId, dto);
  }

  @Get('pos-orders')
  @RequirePermission('pos.view')
  async listOrders(@Param('propertyId') propertyId: string, @Query('status') status?: string) {
    return this.pos.listOrders(propertyId, status);
  }

  @Post('pos-orders')
  @RequirePermission('pos.create')
  async createOrder(@Param('propertyId') propertyId: string, @Body() dto: CreateOrderDto, @Req() req: any) {
    return this.pos.createOrder(propertyId, req.user.sub, dto);
  }

  @Post('pos-orders/:id/status')
  @RequirePermission('pos.create')
  async updateStatus(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.pos.updateStatus(propertyId, id, status);
  }

  @Post('pos-orders/:id/settle')
  @RequirePermission('pos.create')
  async settle(@Param('propertyId') propertyId: string, @Param('id') id: string, @Body() dto: SettleOrderDto) {
    return this.pos.settle(propertyId, id, dto);
  }
}
