import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PlanFeatureGuard } from './plan-feature.guard';

function makeContext(user: any, propertyId: string | undefined, prisma: any, featureKey: string | undefined) {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(featureKey) };
  const guard = new PlanFeatureGuard(reflector as any, prisma);
  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => ({ user, params: { propertyId } }) }),
  } as any;
  return { guard, context };
}

describe('PlanFeatureGuard (section 54)', () => {
  it('allows through immediately when the route declares no plan-gated feature', async () => {
    const prisma = { property: { findUnique: jest.fn() } };
    const { guard, context } = makeContext({ sub: 'u1' }, 'p1', prisma, undefined);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(prisma.property.findUnique).not.toHaveBeenCalled();
  });

  it('allows a Super Admin through regardless of feature/plan', async () => {
    const prisma = { property: { findUnique: jest.fn() } };
    const { guard, context } = makeContext({ sub: 'u1', isSuperAdmin: true }, 'p1', prisma, 'pos');
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('fails closed when a plan-gated route has no property id', async () => {
    const prisma = { property: { findUnique: jest.fn() } };
    const { guard, context } = makeContext({ sub: 'u1' }, undefined, prisma, 'pos');
    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    expect(prisma.property.findUnique).not.toHaveBeenCalled();
  });

  it('returns not found when the property does not exist', async () => {
    const prisma = { property: { findUnique: jest.fn().mockResolvedValue(null) } };
    const { guard, context } = makeContext({ sub: 'u1' }, 'missing', prisma, 'pos');
    await expect(guard.canActivate(context)).rejects.toThrow(NotFoundException);
  });

  it('blocks a STARTER-plan property from a Professional-only feature (pos)', async () => {
    const prisma = {
      property: { findUnique: jest.fn().mockResolvedValue({ id: 'p1', tenantId: 't1' }) },
      tenant: { findUnique: jest.fn().mockResolvedValue({ id: 't1', plan: 'STARTER' }) },
    };
    const { guard, context } = makeContext({ sub: 'u1' }, 'p1', prisma, 'pos');
    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    await expect(guard.canActivate(context)).rejects.toThrow(/not included in your STARTER plan/);
  });

  it('allows a PROFESSIONAL-plan property through the same feature', async () => {
    const prisma = {
      property: { findUnique: jest.fn().mockResolvedValue({ id: 'p1', tenantId: 't1' }) },
      tenant: { findUnique: jest.fn().mockResolvedValue({ id: 't1', plan: 'PROFESSIONAL' }) },
    };
    const { guard, context } = makeContext({ sub: 'u1' }, 'p1', prisma, 'pos');
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('allows an ENTERPRISE-plan property through any feature (wildcard)', async () => {
    const prisma = {
      property: { findUnique: jest.fn().mockResolvedValue({ id: 'p1', tenantId: 't1' }) },
      tenant: { findUnique: jest.fn().mockResolvedValue({ id: 't1', plan: 'ENTERPRISE' }) },
    };
    const { guard, context } = makeContext({ sub: 'u1' }, 'p1', prisma, 'pos');
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});
