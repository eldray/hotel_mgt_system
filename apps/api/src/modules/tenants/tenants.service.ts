import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { PLAN_CONFIG } from '../plans/plan-config';

export function computeUsagePercent(current: number, max: number): number {
  if (max === Infinity) return 0; // unlimited — "percent used" isn't meaningful
  if (max === 0) return current > 0 ? 100 : 0;
  return Math.round((current / max) * 10000) / 100;
}

@Injectable()
export class TenantsService {
  constructor(private readonly prisma: PrismaService) {}

  async usage(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found.');

    const config = PLAN_CONFIG[tenant.plan];
    const [propertyCount, roomCount, userCount] = await Promise.all([
      this.prisma.property.count({ where: { tenantId } }),
      this.prisma.room.count({ where: { property: { tenantId } } }),
      this.prisma.user.count({ where: { tenantId } }),
    ]);

    return {
      tenantId,
      plan: tenant.plan,
      properties: propertyCount,
      rooms: { used: roomCount, limit: config.maxRooms, percent: computeUsagePercent(roomCount, config.maxRooms) },
      users: { used: userCount, limit: config.maxUsers, percent: computeUsagePercent(userCount, config.maxUsers) },
    };
  }

  async suspend(tenantId: string, reason: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found.');
    if (tenant.status === 'SUSPENDED') {
      throw new BadRequestException('This tenant is already suspended.');
    }
    return this.prisma.tenant.update({
      where: { id: tenantId },
      data: { status: 'SUSPENDED', suspendedAt: new Date(), suspendedReason: reason },
    });
  }

  async activate(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found.');
    return this.prisma.tenant.update({
      where: { id: tenantId },
      data: { status: 'ACTIVE', suspendedAt: null, suspendedReason: null },
    });
  }

  async changePlan(tenantId: string, plan: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found.');
    return this.prisma.tenant.update({ where: { id: tenantId }, data: { plan: plan as any } });
  }
}
