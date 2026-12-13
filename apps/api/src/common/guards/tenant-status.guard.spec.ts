import { ForbiddenException } from '@nestjs/common';
import { TenantStatusGuard } from './tenant-status.guard';

function makeContext(user: any, prisma: any) {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) }; // not a @Public() route
  const guard = new TenantStatusGuard(reflector as any, prisma);
  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as any;
  return { guard, context };
}

describe('TenantStatusGuard (sections 54-55)', () => {
  it('allows a Super Admin through without any tenant lookup at all', async () => {
    const prisma = { user: { findUnique: jest.fn() } };
    const { guard, context } = makeContext({ sub: 'u1', isSuperAdmin: true }, prisma);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('allows an ACTIVE tenant through', async () => {
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ tenantId: 't1' }) },
      tenant: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE' }) },
    };
    const { guard, context } = makeContext({ sub: 'u1', isSuperAdmin: false }, prisma);
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('fails closed when the authenticated user has no tenant', async () => {
    const prisma = { user: { findUnique: jest.fn().mockResolvedValue({ tenantId: null }) } };
    const { guard, context } = makeContext({ sub: 'u1', isSuperAdmin: false }, prisma);
    await expect(guard.canActivate(context)).rejects.toThrow(/not associated with an active hotel tenant/i);
  });

  it('fails closed when the tenant record is missing', async () => {
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ tenantId: 'missing-tenant' }) },
      tenant: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const { guard, context } = makeContext({ sub: 'u1', isSuperAdmin: false }, prisma);
    await expect(guard.canActivate(context)).rejects.toThrow(/tenant.*could not be found/i);
  });

  it('blocks a SUSPENDED tenant with the suspension reason in the error', async () => {
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ tenantId: 't1' }) },
      tenant: { findUnique: jest.fn().mockResolvedValue({ status: 'SUSPENDED', suspendedReason: 'Unpaid invoice' }) },
    };
    const { guard, context } = makeContext({ sub: 'u1', isSuperAdmin: false }, prisma);
    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    await expect(guard.canActivate(context)).rejects.toThrow(/Unpaid invoice/);
  });

  it('blocks a TRIAL tenant whose trialEndsAt has passed', async () => {
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ tenantId: 't1' }) },
      tenant: {
        findUnique: jest.fn().mockResolvedValue({ status: 'TRIAL', trialEndsAt: new Date('2020-01-01') }),
      },
    };
    const { guard, context } = makeContext({ sub: 'u1', isSuperAdmin: false }, prisma);
    await expect(guard.canActivate(context)).rejects.toThrow(/trial has ended/i);
  });

  it('allows a TRIAL tenant whose trial has NOT yet expired', async () => {
    const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ tenantId: 't1' }) },
      tenant: { findUnique: jest.fn().mockResolvedValue({ status: 'TRIAL', trialEndsAt: future }) },
    };
    const { guard, context } = makeContext({ sub: 'u1', isSuperAdmin: false }, prisma);
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});
