import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { NightAuditService } from './night-audit.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator';
import { RunAuditDto, ReopenAuditDto } from './dto/night-audit.dto';

@Controller('properties/:propertyId/night-audit')
@RequiresPlanFeature('night-audit') // Professional+ only (section 54)
export class NightAuditController {
  constructor(private readonly nightAudit: NightAuditService) {}

  @Get()
  @RequirePermission('night_audit.view')
  async list(@Param('propertyId') propertyId: string) {
    return this.nightAudit.list(propertyId);
  }

  @Get('preview')
  @RequirePermission('night_audit.view')
  async preview(@Param('propertyId') propertyId: string, @Query('businessDate') businessDate: string) {
    return this.nightAudit.preview(propertyId, new Date(businessDate));
  }

  @Post('run')
  @RequirePermission('night_audit.create')
  async run(@Param('propertyId') propertyId: string, @Body() dto: RunAuditDto, @Req() req: any) {
    return this.nightAudit.run(propertyId, dto.businessDate, req.user.sub);
  }

  @Post('reopen')
  @RequirePermission('night_audit.manage')
  async reopen(@Param('propertyId') propertyId: string, @Body() dto: ReopenAuditDto, @Req() req: any) {
    return this.nightAudit.reopen(propertyId, dto.businessDate, req.user.sub, dto.reason);
  }
}
