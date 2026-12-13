import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { PurchasingService } from './purchasing.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { ReceiveGoodsDto } from './dto/receive-goods.dto';

@Controller('properties/:propertyId/purchase-orders')
@RequiresPlanFeature('purchasing') // Professional+ only (section 54)
export class PurchasingController {
  constructor(private readonly purchasing: PurchasingService) {}

  @Get()
  @RequirePermission('purchases.view')
  async list(@Param('propertyId') propertyId: string, @Query('status') status?: string) {
    return this.purchasing.list(propertyId, status);
  }

  @Post()
  @RequirePermission('purchases.create')
  async create(@Param('propertyId') propertyId: string, @Body() dto: CreatePurchaseOrderDto, @Req() req: any) {
    return this.purchasing.create(propertyId, req.user.sub, dto);
  }

  @Post(':id/submit')
  @RequirePermission('purchases.create')
  async submit(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.purchasing.transition(propertyId, id, 'SUBMITTED');
  }

  @Post(':id/approve')
  @RequirePermission('purchases.approve')
  async approve(@Param('propertyId') propertyId: string, @Param('id') id: string, @Req() req: any) {
    return this.purchasing.transition(propertyId, id, 'APPROVED', req.user.sub);
  }

  @Post(':id/cancel')
  @RequirePermission('purchases.approve')
  async cancel(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.purchasing.transition(propertyId, id, 'CANCELLED');
  }

  @Post(':id/receive')
  @RequirePermission('purchases.create')
  async receive(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: ReceiveGoodsDto,
    @Req() req: any,
  ) {
    return this.purchasing.receive(propertyId, id, req.user.sub, dto.notes);
  }
}
