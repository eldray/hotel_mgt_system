import { Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';

@Controller('properties/:propertyId/notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  // Every user can see their own notifications — no permission check
  // beyond being authenticated for this property (matches section 67's
  // "notifications must respect user permissions" by scoping to the
  // caller's own userId rather than gating behind a role permission).
  @Get()
  async list(@Param('propertyId') propertyId: string, @Query('unread') unread: string, @Req() req: any) {
    return this.notifications.list(propertyId, req.user.sub, unread === 'true');
  }

  @Post(':id/read')
  async markRead(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.notifications.markRead(propertyId, id);
  }

  // Broadcast/system notifications (no specific userId) — this one IS
  // permission-gated, since creating an alert for everyone at a property
  // is a staff action, not something every user does for themself.
  @Get('broadcast')
  @RequirePermission('notifications.view')
  async listBroadcast(@Param('propertyId') propertyId: string) {
    return this.notifications.list(propertyId);
  }
}
