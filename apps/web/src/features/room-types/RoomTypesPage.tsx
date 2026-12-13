import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable } from '../../components/DataTable';
import { Button, Field, TextInput, TextArea } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { ErrorBanner } from '../../components/DataTable';
import { apiErrorMessage } from '../../utils/errors';

interface RoomType {
  id: string;
  name: string;
  maxOccupancy: number;
  bedType: string | null;
  numberOfBeds: number;
  baseRate: string;
  description: string | null;
}

export function RoomTypesPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', maxOccupancy: 2, bedType: '', numberOfBeds: 1, baseRate: '', description: '' });

  const { data: roomTypes, isLoading } = useQuery({
    queryKey: ['room-types', activeProperty?.id],
    queryFn: async () => (await api.get<RoomType[]>(`/properties/${activeProperty!.id}/room-types`)).data,
    enabled: !!activeProperty,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/room-types`, {
        ...form,
        maxOccupancy: Number(form.maxOccupancy),
        numberOfBeds: Number(form.numberOfBeds),
        baseRate: Number(form.baseRate),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['room-types', activeProperty?.id] });
      setModalOpen(false);
      setForm({ name: '', maxOccupancy: 2, bedType: '', numberOfBeds: 1, baseRate: '', description: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader
        title="Room Types"
        description="The categories your rooms are grouped into, with a base nightly rate."
        action={<Button onClick={() => setModalOpen(true)}>New Room Type</Button>}
      />

      <DataTable<RoomType>
        rows={roomTypes}
        isLoading={isLoading}
        keyFn={(r) => r.id}
        emptyMessage="No room types yet. Create your first one to start adding rooms."
        columns={[
          { header: 'Name', render: (r) => <span className="font-medium text-slate-900">{r.name}</span> },
          { header: 'Max occupancy', render: (r) => r.maxOccupancy },
          { header: 'Bed', render: (r) => r.bedType ?? '—' },
          { header: 'Base rate', render: (r) => `GH₵${Number(r.baseRate).toFixed(2)}` },
        ]}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Room Type">
        {error && <ErrorBanner message={error} />}
        <Field label="Name">
          <TextInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Max occupancy">
            <TextInput
              type="number"
              min={1}
              value={form.maxOccupancy}
              onChange={(e) => setForm({ ...form, maxOccupancy: Number(e.target.value) })}
            />
          </Field>
          <Field label="Number of beds">
            <TextInput
              type="number"
              min={1}
              value={form.numberOfBeds}
              onChange={(e) => setForm({ ...form, numberOfBeds: Number(e.target.value) })}
            />
          </Field>
        </div>
        <Field label="Bed type">
          <TextInput value={form.bedType} onChange={(e) => setForm({ ...form, bedType: e.target.value })} placeholder="e.g. Queen" />
        </Field>
        <Field label="Base rate (per night)">
          <TextInput
            type="number"
            min={0}
            step="0.01"
            value={form.baseRate}
            onChange={(e) => setForm({ ...form, baseRate: e.target.value })}
            required
          />
        </Field>
        <Field label="Description">
          <TextArea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.name || !form.baseRate}>
          {createMutation.isPending ? 'Creating…' : 'Create Room Type'}
        </Button>
      </Modal>
    </div>
  );
}
