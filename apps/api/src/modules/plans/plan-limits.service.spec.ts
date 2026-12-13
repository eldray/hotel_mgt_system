import { ForbiddenException } from '@nestjs/common';
import { PlanLimitsService } from './plan-limits.service';

describe('PlanLimitsService.assertCanAddRoom (section 54)', () => {
  it('allows adding a room when under the plan limit', async () => {
    const prisma = {
      property: { findUniqueOrThrow: jest.fn().mockResolvedValue({ tenantId: 't1' }) },
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 't1', plan: 'STARTER' }) },
      room: { count: jest.fn().mockResolvedValue(14) }, // STARTER limit is 15
    };
    const service = new PlanLimitsService(prisma as any);
    await expect(service.assertCanAddRoom('p1')).resolves.toBeUndefined();
  });

  it('blocks adding a room once the plan limit is reached', async () => {
    const prisma = {
      property: { findUniqueOrThrow: jest.fn().mockResolvedValue({ tenantId: 't1' }) },
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 't1', plan: 'STARTER' }) },
      room: { count: jest.fn().mockResolvedValue(15) }, // at the STARTER limit
    };
    const service = new PlanLimitsService(prisma as any);
    await expect(service.assertCanAddRoom('p1')).rejects.toThrow(ForbiddenException);
    await expect(service.assertCanAddRoom('p1')).rejects.toThrow(/STARTER plan allows up to 15 rooms/);
  });

  it('counts rooms across the WHOLE tenant (all properties), not just one property', async () => {
    const prisma = {
      property: { findUniqueOrThrow: jest.fn().mockResolvedValue({ tenantId: 't1' }) },
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 't1', plan: 'STARTER' }) },
      room: { count: jest.fn().mockResolvedValue(5) },
    };
    const service = new PlanLimitsService(prisma as any);
    await service.assertCanAddRoom('p1');
    // The count query must be scoped by tenant, not by the single property.
    expect(prisma.room.count).toHaveBeenCalledWith({ where: { property: { tenantId: 't1' } } });
  });

  it('never blocks an ENTERPRISE plan (effectively unlimited)', async () => {
    const prisma = {
      property: { findUniqueOrThrow: jest.fn().mockResolvedValue({ tenantId: 't1' }) },
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 't1', plan: 'ENTERPRISE' }) },
      room: { count: jest.fn().mockResolvedValue(10000) },
    };
    const service = new PlanLimitsService(prisma as any);
    await expect(service.assertCanAddRoom('p1')).resolves.toBeUndefined();
  });
});

describe('PlanLimitsService.assertCanAddUser (section 54)', () => {
  it('blocks adding a user once the plan limit is reached', async () => {
    const prisma = {
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 't1', plan: 'STARTER' }) },
      user: { count: jest.fn().mockResolvedValue(5) }, // STARTER limit is 5
    };
    const service = new PlanLimitsService(prisma as any);
    await expect(service.assertCanAddUser('t1')).rejects.toThrow(/STARTER plan allows up to 5 users/);
  });

  it('allows adding a user when under the limit', async () => {
    const prisma = {
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 't1', plan: 'PROFESSIONAL' }) },
      user: { count: jest.fn().mockResolvedValue(3) }, // PROFESSIONAL limit is 20
    };
    const service = new PlanLimitsService(prisma as any);
    await expect(service.assertCanAddUser('t1')).resolves.toBeUndefined();
  });
});
