import { Module } from '@nestjs/common';
import { InvoicesController } from './invoices.controller';
import { InvoicingService } from './invoicing.service';

@Module({
  controllers: [InvoicesController],
  providers: [InvoicingService],
  exports: [InvoicingService],
})
export class BillingModule {}
