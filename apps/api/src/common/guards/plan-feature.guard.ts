import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PLAN_FEATURE_KEY } from '../decorators/requires-plan-feature.decorator';
import { PrismaService } from '../../config/prisma.service';
import { planHasFeature } from '../../modules/plans/plan-config';

@Injectable()
export class PlanFeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const featureKey = this.reflector.getAllAndOverride<string>(PLAN_FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!featureKey) return true; // route doesn't declare a plan-gated feature

    const req = context.switchToHttp().getRequest();
    if (req.user?.isSuperAdmin) return true; // platform admin isn't subject to a tenant's plan

    const propertyId: string | undefined = req.params?.propertyId;
    if (!propertyId) {
      throw new ForbiddenException('A property context is required for this plan-gated feature.');
    }

    const property = await this.prisma.property.findUnique({ where: { id: propertyId } });
    if (!property) throw new NotFoundException('Property not found.');

    const tenant = await this.prisma.tenant.findUnique({ where: { id: property.tenantId } });
    if (!tenant || !planHasFeature(tenant.plan, featureKey)) {
      throw new ForbiddenException(
        `The "${featureKey}" feature is not included in your ${tenant?.plan ?? 'current'} plan. Upgrade to unlock it.`,
      );
    }
    return true;
  }
}
