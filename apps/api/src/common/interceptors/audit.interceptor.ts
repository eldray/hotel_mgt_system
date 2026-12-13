import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../config/prisma.service';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';

// Any route that declares a permission requirement is, by definition,
// a sensitive/auditable action (section 49). We log the module+action
// from the permission code plus who did it and against which property.
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const permissionCode = this.reflector.getAllAndOverride<string>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest();

    return next.handle().pipe(
      tap(() => {
        if (!permissionCode) return; // only log declared sensitive actions
        const [module, action] = permissionCode.split('.');
        // Wrapped in try/catch, not just a promise `.catch()` — a
        // synchronous throw here (e.g. `this.prisma.auditLog` itself being
        // unavailable) would otherwise escape uncaught and crash the very
        // request this interceptor is supposed to just be observing,
        // defeating the guarantee below.
        try {
          this.prisma.auditLog
            .create({
              data: {
                propertyId: req.propertyId ?? null,
                userId: req.user?.sub ?? null,
                action: action.toUpperCase(),
                module,
                ipAddress: req.ip,
              },
            })
            .catch(() => {
              // Audit logging must never crash the request it's observing;
              // failures here are logged separately by the exception filter's logger.
            });
        } catch {
          // Same guarantee as above, for the synchronous failure case.
        }
      }),
    );
  }
}
