import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth } from './useAuth';

export function usePermissions() {
  const { user, activeProperty } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['permissions', user?.id, activeProperty?.id],
    queryFn: async () =>
      (await api.get<{ role: string; permissions: string[] }>(`/properties/${activeProperty!.id}/permissions`)).data,
    enabled: !!user && !!activeProperty,
  });
  // UI convenience only: the API's PermissionsGuard remains the real check.
  const can = (perm?: string) => !perm || !!user?.isSuperAdmin || !!data?.permissions.includes(perm);
  return { role: data?.role ?? (user?.isSuperAdmin ? 'Super Admin' : ''), can, isLoading };
}
