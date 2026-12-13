import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { PageHeader, DataTable, StatusPill } from '../../components/DataTable';

interface Tenant {
  id: string;
  name: string;
  status: string;
  plan: string;
  properties: { id: string }[];
}

export function TenantsListPage() {
  const navigate = useNavigate();
  const { data: tenants, isLoading } = useQuery({
    queryKey: ['admin-tenants'],
    queryFn: async () => (await api.get<Tenant[]>('/tenants')).data,
  });

  return (
    <div>
      <PageHeader title="Tenants" description="Every hotel group on the platform." />
      <DataTable<Tenant>
        rows={tenants}
        isLoading={isLoading}
        keyFn={(t) => t.id}
        onRowClick={(t) => navigate(`/admin/tenants/${t.id}`)}
        emptyMessage="No tenants yet."
        columns={[
          { header: 'Name', render: (t) => <span className="font-medium text-slate-900">{t.name}</span> },
          { header: 'Plan', render: (t) => t.plan },
          { header: 'Properties', render: (t) => t.properties.length },
          {
            header: 'Status',
            render: (t) => <StatusPill label={t.status} tone={t.status === 'ACTIVE' ? 'positive' : t.status === 'SUSPENDED' ? 'negative' : 'warning'} />,
          },
        ]}
      />
    </div>
  );
}
