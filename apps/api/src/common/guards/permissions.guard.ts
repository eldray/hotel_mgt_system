import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';
import { PrismaService } from '../../config/prisma.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission = this.reflector.getAllAndOverride<string | string[]>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredPermission) return true; // route doesn't declare a permission requirement
    const requiredPermissions = Array.isArray(requiredPermission)
      ? requiredPermission
      : [requiredPermission];

    const req = context.switchToHttp().getRequest();

    // Super Admins operate at platform level and are not subject to
    // per-property RBAC checks (they have their own, separate guarded routes).
    if (req.user?.isSuperAdmin) return true;

    // Every property-scoped route is nested under `/properties/:propertyId/...`
    // (see settings/users/roles/audit controllers), so the route param is the
    // single source of truth for "which property is this request against" —
    // no separate header to trust or fake.
    const propertyId: string | undefined = req.params?.propertyId;
    if (!propertyId) {
      throw new ForbiddenException('No active property selected.');
    }
    req.propertyId = propertyId; // available to the AuditInterceptor afterward

    const userProperty = await this.prisma.userProperty.findUnique({
      where: { userId_propertyId: { userId: req.user.sub, propertyId } },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });

    const grantedPermission = requiredPermissions.find((code) =>
      userProperty?.role.permissions.some(
        (rp: { permission: { code: string } }) => rp.permission.code === code,
      ),
    );

    if (!grantedPermission) {
      throw new ForbiddenException(
        `You don't have permission to perform this action (${requiredPermissions.join(' or ')}).`,
      );
    }

    req.grantedPermission = grantedPermission;
    return true;
  }
}
