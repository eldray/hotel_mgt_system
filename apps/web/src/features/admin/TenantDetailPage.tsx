import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { PageHeader, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, SelectInput, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface Usage {
  tenantId: string;
  plan: string;
  properties: number;
  rooms: { used: number; limit: number; percent: number };
  users: { used: number; limit: number; percent: number };
}
interface Tenant {
  id: string;
  name: string;
  status: string;
  plan: string;
  suspendedReason: string | null;
}

function UsageBar({ label, used, limit, percent }: { label: string; used: number; limit: number; percent: number }) {
  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs text-slate-500 mb-1">
        <span>{label}</span>
        <span>{used} / {limit === Infinity ? '∞' : limit}</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${percent >= 90 ? 'bg-red-500' : percent >= 70 ? 'bg-amber-500' : 'bg-emerald-500'}`}
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
    </div>
  );
}

export function TenantDetailPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [planValue, setPlanValue] = useState('');

  const { data: tenant } = useQuery({
    queryKey: ['admin-tenant', tenantId],
    queryFn: async () => (await api.get<Tenant>(`/tenants/${tenantId}`)).data,
    enabled: !!tenantId,
  });

  const { data: usage } = useQuery({
    queryKey: ['admin-tenant-usage', tenantId],
    queryFn: async () => (await api.get<Usage>(`/tenants/${tenantId}/usage`)).data,
    enabled: !!tenantId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-tenant', tenantId] });
    queryClient.invalidateQueries({ queryKey: ['admin-tenants'] });
  };

  const suspendMutation = useMutation({
    mutationFn: async () => api.post(`/tenants/${tenantId}/suspend`, { reason }),
    onSuccess: () => { invalidate(); setSuspendModalOpen(false); setReason(''); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const activateMutation = useMutation({
    mutationFn: async () => api.post(`/tenants/${tenantId}/activate`),
    onSuccess: invalidate,
    onError: (err) => alert(apiErrorMessage(err)),
  });

  const changePlanMutation = useMutation({
    mutationFn: async () => api.post(`/tenants/${tenantId}/plan`, { plan: planValue }),
    onSuccess: () => { invalidate(); queryClient.invalidateQueries({ queryKey: ['admin-tenant-usage', tenantId] }); setPlanValue(''); },
    onError: (err) => alert(apiErrorMessage(err)),
  });

  if (!tenant || !usage) return <div className="text-sm text-slate-500">Loading…</div>;

  return (
    <div>
      <button onClick={() => navigate('/admin/tenants')} className="text-xs text-slate-500 hover:text-slate-700 mb-3">← All tenants</button>
      <PageHeader
        title={tenant.name}
        description={tenant.suspendedReason ? `Suspended: ${tenant.suspendedReason}` : undefined}
        action={
          tenant.status === 'SUSPENDED' ? (
            <Button onClick={() => activateMutation.mutate()} disabled={activateMutation.isPending}>Reactivate</Button>
          ) : (
            <Button variant="danger" onClick={() => setSuspendModalOpen(true)}>Suspend</Button>
          )
        }
      />

      <div className="flex items-center gap-3 mb-6">
        <StatusPill label={tenant.status} tone={tenant.status === 'ACTIVE' ? 'positive' : tenant.status === 'SUSPENDED' ? 'negative' : 'warning'} />
        <span className="text-sm text-slate-500">Plan: {tenant.plan}</span>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Usage</h3>
          <UsageBar label="Rooms" {...usage.rooms} />
          <UsageBar label="Users" {...usage.users} />
          <p className="text-xs text-slate-400 mt-2">{usage.properties} propert{usage.properties === 1 ? 'y' : 'ies'}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Change Plan</h3>
          {error && <ErrorBanner message={error} />}
          <Field label="New plan">
            <SelectInput value={planValue || tenant.plan} onChange={(e) => setPlanValue(e.target.value)}>
              <option value="STARTER">Starter</option>
              <option value="PROFESSIONAL">Professional</option>
              <option value="ENTERPRISE">Enterprise</option>
            </SelectInput>
          </Field>
          <Button onClick={() => changePlanMutation.mutate()} disabled={changePlanMutation.isPending || !planValue || planValue === tenant.plan}>
            {changePlanMutation.isPending ? 'Updating…' : 'Update Plan'}
          </Button>
        </div>
      </div>

      <Modal open={suspendModalOpen} onClose={() => setSuspendModalOpen(false)} title={`Suspend ${tenant.name}`}>
        {error && <ErrorBanner message={error} />}
        <Field label="Reason">
          <TextInput value={reason} onChange={(e) => setReason(e.target.value)} required />
        </Field>
        <Button variant="danger" onClick={() => suspendMutation.mutate()} disabled={suspendMutation.isPending || reason.length < 3}>
          {suspendMutation.isPending ? 'Suspending…' : 'Suspend Tenant'}
        </Button>
      </Modal>
    </div>
  );
}
