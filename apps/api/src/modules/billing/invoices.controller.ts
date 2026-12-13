import { Body, Controller, Get, NotFoundException, Param, Post, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { VoidInvoiceDto } from './dto/void-invoice.dto';

@Controller('properties/:propertyId/invoices')
export class InvoicesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermission('invoices.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.prisma.invoice.findMany({
      where: { propertyId },
      orderBy: { issuedAt: 'desc' },
    });
  }

  @Get(':id')
  @RequirePermission('invoices.view')
  async get(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id }, include: { items: true } });
    if (!invoice || invoice.propertyId !== propertyId) {
      throw new NotFoundException('Invoice not found.');
    }
    return invoice;
  }

  // Voiding never deletes the row (section 15/49) — it's flagged and kept
  // for audit, with a mandatory reason.
  @Post(':id/void')
  @RequirePermission('invoices.void')
  async voidInvoice(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: VoidInvoiceDto,
  ) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice || invoice.propertyId !== propertyId) {
      throw new NotFoundException('Invoice not found.');
    }
    if (invoice.status === 'VOIDED') {
      throw new BadRequestException('Invoice is already voided.');
    }
    return this.prisma.invoice.update({
      where: { id },
      data: { status: 'VOIDED', voidedAt: new Date(), voidReason: dto.reason },
    });
  }
}
