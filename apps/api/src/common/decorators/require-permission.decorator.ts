import { SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'requiredPermission';

/**
 * Usage: @RequirePermission('reservations.create')
 * Checked by PermissionsGuard against the caller's role for the
 * property referenced in the request (req.propertyId).
 */
export const RequirePermission = (permissionCode: string | string[]) =>
  SetMetadata(PERMISSION_KEY, permissionCode);
