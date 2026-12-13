import { ForbiddenException } from '@nestjs/common';
import { PermissionsGuard } from './permissions.guard';

function makeContext(permissionCodes: string[], user: any = { sub: 'cashier-1' }) {
  const req: any = { user, params: { propertyId: 'property-1' } };
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(['cashier_shift.manage', 'cashier_shift.create']) };
  const prisma = {
    userProperty: {
      findUnique: jest.fn().mockResolvedValue({
        role: {
          permissions: permissionCodes.map((code) => ({ permission: { code } })),
        },
      }),
    },
  };
  const guard = new PermissionsGuard(reflector as any, prisma as any);
  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => req }),
  } as any;
  return { guard, context, req };
}

describe('PermissionsGuard alternative permissions', () => {
  it('allows a cashier with the create permission and records the matched permission', async () => {
    const { guard, context, req } = makeContext(['cashier_shift.create']);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.grantedPermission).toBe('cashier_shift.create');
  });

  it('allows a manager with the manage permission and records the manager override', async () => {
    const { guard, context, req } = makeContext(['cashier_shift.manage']);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.grantedPermission).toBe('cashier_shift.manage');
  });

  it('prefers the first declared permission when the user has both', async () => {
    const { guard, context, req } = makeContext(['cashier_shift.create', 'cashier_shift.manage']);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.grantedPermission).toBe('cashier_shift.manage');
  });

  it('rejects a user with neither permission', async () => {
    const { guard, context } = makeContext(['cashier_shift.view']);

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });
});
