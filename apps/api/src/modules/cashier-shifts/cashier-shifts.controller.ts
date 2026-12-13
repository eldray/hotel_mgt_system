import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { CashierShiftsService } from './cashier-shifts.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { OpenShiftDto } from './dto/open-shift.dto';
import { CloseShiftDto } from './dto/close-shift.dto';

@Controller('properties/:propertyId/cashier-shifts')
export class CashierShiftsController {
  constructor(private readonly shifts: CashierShiftsService) {}

  @Get()
  @RequirePermission('cashier_shift.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.shifts.list(propertyId);
  }

  @Post()
  @RequirePermission('cashier_shift.create')
  async open(@Param('propertyId') propertyId: string, @Body() dto: OpenShiftDto, @Req() req: any) {
    return this.shifts.open(propertyId, req.user.sub, dto.openingBalance);
  }

  // NOTE (documented simplification): closing a shift only checks that the
  // caller holds `cashier_shift.create` for this property — it does not
  // currently restrict closing to the shift's own owner vs. a supervisor.
  // A stricter version would require an "OR" of (own shift) vs.
  // (cashier_shift.manage), which the current single-permission
  // PermissionsGuard doesn't express; worth revisiting before this goes
  // into a deployment with multiple cashiers sharing a shift float.
  @Post(':id/close')
  @RequirePermission('cashier_shift.create')
  async close(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: CloseShiftDto,
  ) {
    return this.shifts.close(propertyId, id, dto.closingActual, dto.varianceReason);
  }
}
