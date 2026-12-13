import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, ErrorBanner } from '../../components/DataTable';
import { Button, Field, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

export interface Supplier {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
}

export function SuppliersPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', contactName: '', phone: '', email: '' });

  const { data: suppliers, isLoading } = useQuery({
    queryKey: ['suppliers', activeProperty?.id],
    queryFn: async () => (await api.get<Supplier[]>(`/properties/${activeProperty!.id}/suppliers`)).data,
    enabled: !!activeProperty,
  });

  const createMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/suppliers`, form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers', activeProperty?.id] });
      setModalOpen(false);
      setForm({ name: '', contactName: '', phone: '', email: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Suppliers" action={<Button onClick={() => setModalOpen(true)}>New Supplier</Button>} />

      <DataTable<Supplier>
        rows={suppliers}
        isLoading={isLoading}
        keyFn={(s) => s.id}
        emptyMessage="No suppliers yet."
        columns={[
          { header: 'Name', render: (s) => <span className="font-medium text-slate-900">{s.name}</span> },
          { header: 'Contact', render: (s) => s.contactName ?? '—' },
          { header: 'Phone', render: (s) => s.phone ?? '—' },
          { header: 'Email', render: (s) => s.email ?? '—' },
        ]}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Supplier">
        {error && <ErrorBanner message={error} />}
        <Field label="Name">
          <TextInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </Field>
        <Field label="Contact name">
          <TextInput value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
        </Field>
        <Field label="Phone">
          <TextInput value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="Email">
          <TextInput type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.name}>
          {createMutation.isPending ? 'Creating…' : 'Create Supplier'}
        </Button>
      </Modal>
    </div>
  );
}
