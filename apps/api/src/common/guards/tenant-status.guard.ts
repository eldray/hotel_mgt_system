import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../config/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class TenantStatusGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    if (req.user?.isSuperAdmin) return true; // Super Admin is platform-level, not tenant-scoped
    if (!req.user?.sub) {
      throw new ForbiddenException('Authenticated user context is missing.');
    }

    const user = await this.prisma.user.findUnique({ where: { id: req.user.sub } });
    if (!user?.tenantId) {
      throw new ForbiddenException('This account is not associated with an active hotel tenant.');
    }

    const tenant = await this.prisma.tenant.findUnique({ where: { id: user.tenantId } });
    if (!tenant) {
      throw new ForbiddenException('The hotel tenant for this account could not be found.');
    }

    if (tenant.status === 'SUSPENDED') {
      throw new ForbiddenException(
        `Your hotel's account has been suspended${tenant.suspendedReason ? `: ${tenant.suspendedReason}` : '.'} Contact support to resolve this.`,
      );
    }

    if (tenant.status === 'TRIAL' && tenant.trialEndsAt && tenant.trialEndsAt < new Date()) {
      throw new ForbiddenException('Your free trial has ended. Upgrade your plan to continue using Keystead PMS.');
    }

    return true;
  }
}
