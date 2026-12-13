import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { FoliosService } from './folios.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { AddFolioItemDto } from './dto/add-folio-item.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';

@Controller('properties/:propertyId/stays/:stayId')
export class FoliosController {
  constructor(private readonly folios: FoliosService) {}

  @Get('folio')
  @RequirePermission('invoices.view')
  async getFolio(@Param('propertyId') propertyId: string, @Param('stayId') stayId: string) {
    return this.folios.getFolio(propertyId, stayId);
  }

  @Post('folio/items')
  @RequirePermission('invoices.create')
  async addItem(
    @Param('propertyId') propertyId: string,
    @Param('stayId') stayId: string,
    @Body() dto: AddFolioItemDto,
  ) {
    return this.folios.addItem(propertyId, stayId, dto);
  }

  @Post('folio/payments')
  @RequirePermission('payments.create')
  async recordPayment(
    @Param('propertyId') propertyId: string,
    @Param('stayId') stayId: string,
    @Body() dto: RecordPaymentDto,
  ) {
    return this.folios.recordPayment(propertyId, stayId, dto);
  }

  @Post('check-out')
  @RequirePermission('checkout.create')
  async checkOut(@Param('propertyId') propertyId: string, @Param('stayId') stayId: string) {
    return this.folios.checkOut(propertyId, stayId);
  }
}
