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

  // Cashiers may close their own shift; supervisors with cashier_shift.manage
  // may close another cashier's shift when operationally necessary.
  @Post(':id/close')
  @RequirePermission(['cashier_shift.create', 'cashier_shift.manage'])
  async close(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: CloseShiftDto,
    @Req() req: any,
  ) {
    const canManageOthers =
      req.user?.isSuperAdmin || req.grantedPermission === 'cashier_shift.manage';
    return this.shifts.close(
      propertyId, id, dto.closingActual, dto.varianceReason, req.user.sub, canManageOthers,
    );
  }
}
