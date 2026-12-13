import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { ServicesService } from './services.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CreateServiceDto } from './dto/create-service.dto';
import { CreateServiceOrderDto } from './dto/create-service-order.dto';

@Controller('properties/:propertyId')
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get('services')
  @RequirePermission('reservations.view')
  async listCatalog(@Param('propertyId') propertyId: string) {
    return this.services.listCatalog(propertyId);
  }

  @Post('services')
  @RequirePermission('settings.manage')
  async createCatalogItem(@Param('propertyId') propertyId: string, @Body() dto: CreateServiceDto) {
    return this.services.createCatalogItem(propertyId, dto);
  }

  @Get('service-orders')
  @RequirePermission('reservations.view')
  async listOrders(@Param('propertyId') propertyId: string) {
    return this.services.listOrders(propertyId);
  }

  @Post('service-orders')
  @RequirePermission('reservations.create')
  async createOrder(@Param('propertyId') propertyId: string, @Body() dto: CreateServiceOrderDto, @Req() req: any) {
    return this.services.createOrder(propertyId, req.user.sub, dto);
  }
}
