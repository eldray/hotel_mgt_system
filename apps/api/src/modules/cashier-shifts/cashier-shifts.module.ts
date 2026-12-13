import { Module } from '@nestjs/common';
import { CashierShiftsController } from './cashier-shifts.controller';
import { CashierShiftsService } from './cashier-shifts.service';

@Module({
  controllers: [CashierShiftsController],
  providers: [CashierShiftsService],
})
export class CashierShiftsModule {}
