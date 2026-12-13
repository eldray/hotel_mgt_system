import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, ErrorBanner } from '../../components/DataTable';
import { Button, Field, TextInput, SelectInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

export interface Guest {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  guestType: string;
  companyName: string | null;
}

const GUEST_TYPES = ['INDIVIDUAL', 'CORPORATE', 'GOVERNMENT', 'TRAVEL_AGENT', 'VIP', 'GROUP', 'OTHER'];

export function GuestsPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', guestType: 'INDIVIDUAL', companyName: '' });

  const { data: guests, isLoading } = useQuery({
    queryKey: ['guests', activeProperty?.id, search],
    queryFn: async () =>
      (await api.get<Guest[]>(`/properties/${activeProperty!.id}/guests`, { params: search ? { q: search } : {} })).data,
    enabled: !!activeProperty,
  });

  const createMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/guests`, form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guests', activeProperty?.id] });
      setModalOpen(false);
      setForm({ firstName: '', lastName: '', email: '', phone: '', guestType: 'INDIVIDUAL', companyName: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader
        title="Guests"
        description="Search across your whole hotel group — guest records aren't limited to this property."
        action={<Button onClick={() => setModalOpen(true)}>New Guest</Button>}
      />

      <div className="mb-4">
        <TextInput
          placeholder="Search by name, phone, or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
      </div>

      <DataTable<Guest>
        rows={guests}
        isLoading={isLoading}
        keyFn={(g) => g.id}
        emptyMessage="No guests found."
        columns={[
          { header: 'Name', render: (g) => <span className="font-medium text-slate-900">{g.firstName} {g.lastName}</span> },
          { header: 'Phone', render: (g) => g.phone ?? '—' },
          { header: 'Email', render: (g) => g.email ?? '—' },
          { header: 'Type', render: (g) => g.guestType.replace(/_/g, ' ') },
          { header: 'Company', render: (g) => g.companyName ?? '—' },
        ]}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Guest">
        {error && <ErrorBanner message={error} />}
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name">
            <TextInput value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
          </Field>
          <Field label="Last name">
            <TextInput value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
          </Field>
        </div>
        <Field label="Phone">
          <TextInput value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="Email">
          <TextInput type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Guest type">
          <SelectInput value={form.guestType} onChange={(e) => setForm({ ...form, guestType: e.target.value })}>
            {GUEST_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, ' ')}
              </option>
            ))}
          </SelectInput>
        </Field>
        {form.guestType === 'CORPORATE' && (
          <Field label="Company name">
            <TextInput value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
          </Field>
        )}
        <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.firstName || !form.lastName}>
          {createMutation.isPending ? 'Creating…' : 'Create Guest'}
        </Button>
      </Modal>
    </div>
  );
}
