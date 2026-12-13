import { SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'requiredPermission';

/**
 * Usage: @RequirePermission('reservations.create') or @RequirePermission(['cashier_shift.manage', 'cashier_shift.create'])
 * Checked by PermissionsGuard against the caller's role for the
 * property referenced in the request (req.propertyId). Arrays are OR requirements.
 */
export const RequirePermission = (permissionCode: string | string[]) =>
  SetMetadata(PERMISSION_KEY, permissionCode);
