import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { PLAN_CONFIG, planHasFeature } from './plan-config';

@Injectable()
export class PlanLimitsService {
  constructor(private readonly prisma: PrismaService) {}

  async assertCanAddRoom(propertyId: string) {
    const property = await this.prisma.property.findUniqueOrThrow({ where: { id: propertyId } });
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: property.tenantId } });
    const config = PLAN_CONFIG[tenant.plan];

    const currentRoomCount = await this.prisma.room.count({
      where: { property: { tenantId: tenant.id } },
    });

    if (currentRoomCount >= config.maxRooms) {
      throw new ForbiddenException(
        `Your ${tenant.plan} plan allows up to ${config.maxRooms} rooms across your hotel group. Upgrade your plan to add more.`,
      );
    }
  }

  async assertCanAddUser(tenantId: string) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const config = PLAN_CONFIG[tenant.plan];

    const currentUserCount = await this.prisma.user.count({ where: { tenantId } });

    if (currentUserCount >= config.maxUsers) {
      throw new ForbiddenException(
        `Your ${tenant.plan} plan allows up to ${config.maxUsers} users. Upgrade your plan to add more.`,
      );
    }
  }

  async assertFeatureEnabled(tenantId: string, featureKey: string) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    if (!planHasFeature(tenant.plan, featureKey)) {
      throw new ForbiddenException(
        `The "${featureKey}" feature is not included in your ${tenant.plan} plan. Upgrade to unlock it.`,
      );
    }
  }
}
