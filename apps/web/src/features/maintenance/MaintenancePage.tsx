import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, SelectInput, TextArea, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface Ticket {
  id: string;
  issueType: string;
  priority: string;
  status: string;
  description: string;
  room: { roomNumber: string } | null;
}
interface Room {
  id: string;
  roomNumber: string;
}

const ISSUE_TYPES = ['PLUMBING', 'ELECTRICAL', 'AC', 'TV', 'FURNITURE', 'WATER', 'GENERATOR', 'INTERNET', 'OTHER'];
const NEXT_STATUS: Record<string, string[]> = {
  OPEN: ['ASSIGNED', 'CLOSED'],
  ASSIGNED: ['IN_PROGRESS'],
  IN_PROGRESS: ['WAITING_FOR_PARTS', 'COMPLETED'],
  WAITING_FOR_PARTS: ['IN_PROGRESS'],
  COMPLETED: ['CLOSED'],
};

export function MaintenancePage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ roomId: '', issueType: 'OTHER', priority: 'NORMAL', description: '', blockRoom: false });

  const { data: tickets, isLoading } = useQuery({
    queryKey: ['maintenance-tickets', activeProperty?.id, statusFilter],
    queryFn: async () =>
      (await api.get<Ticket[]>(`/properties/${activeProperty!.id}/maintenance-tickets`, { params: statusFilter ? { status: statusFilter } : {} })).data,
    enabled: !!activeProperty,
  });

  const { data: rooms } = useQuery({
    queryKey: ['rooms-admin', activeProperty?.id],
    queryFn: async () => (await api.get<Room[]>(`/properties/${activeProperty!.id}/rooms`)).data,
    enabled: !!activeProperty,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['maintenance-tickets', activeProperty?.id] });
    queryClient.invalidateQueries({ queryKey: ['room-map', activeProperty?.id] });
  };

  const createMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/maintenance-tickets`, { ...form, roomId: form.roomId || undefined }),
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      setForm({ roomId: '', issueType: 'OTHER', priority: 'NORMAL', description: '', blockRoom: false });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      api.post(`/properties/${activeProperty!.id}/maintenance-tickets/${id}/status`, { status }),
    onSuccess: invalidate,
    onError: (err) => alert(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Maintenance" action={<Button onClick={() => setModalOpen(true)}>New Ticket</Button>} />

      <div className="mb-4">
        <SelectInput value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="max-w-xs">
          <option value="">All statuses</option>
          {Object.keys(NEXT_STATUS).concat('CLOSED').map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </SelectInput>
      </div>

      <DataTable<Ticket>
        rows={tickets}
        isLoading={isLoading}
        keyFn={(t) => t.id}
        emptyMessage="No maintenance tickets."
        columns={[
          { header: 'Room', render: (t) => t.room?.roomNumber ?? '—' },
          { header: 'Issue', render: (t) => t.issueType },
          { header: 'Description', render: (t) => <span className="max-w-xs truncate block">{t.description}</span> },
          { header: 'Priority', render: (t) => <StatusPill label={t.priority} tone={t.priority === 'HIGH' ? 'negative' : 'neutral'} /> },
          { header: 'Status', render: (t) => <StatusPill label={t.status} tone={t.status === 'CLOSED' ? 'positive' : 'warning'} /> },
          {
            header: '',
            render: (t) => {
              const options = NEXT_STATUS[t.status];
              if (!options) return null;
              return (
                <div className="flex gap-1.5">
                  {options.map((s) => (
                    <Button key={s} variant="secondary" onClick={() => statusMutation.mutate({ id: t.id, status: s })}>
                      {s.replace(/_/g, ' ')}
                    </Button>
                  ))}
                </div>
              );
            },
          },
        ]}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Maintenance Ticket">
        {error && <ErrorBanner message={error} />}
        <Field label="Room (optional — leave blank for a common area)">
          <SelectInput value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}>
            <option value="">None</option>
            {rooms?.map((r) => <option key={r.id} value={r.id}>{r.roomNumber}</option>)}
          </SelectInput>
        </Field>
        <Field label="Issue type">
          <SelectInput value={form.issueType} onChange={(e) => setForm({ ...form, issueType: e.target.value })}>
            {ISSUE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </SelectInput>
        </Field>
        <Field label="Priority">
          <SelectInput value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            <option value="LOW">Low</option>
            <option value="NORMAL">Normal</option>
            <option value="HIGH">High</option>
          </SelectInput>
        </Field>
        <Field label="Description">
          <TextArea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
        </Field>
        {form.roomId && (
          <label className="flex items-center gap-2 text-sm text-slate-700 mb-4">
            <input type="checkbox" checked={form.blockRoom} onChange={(e) => setForm({ ...form, blockRoom: e.target.checked })} />
            Take this room out of service immediately (if it isn't currently occupied)
          </label>
        )}
        <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.description}>
          {createMutation.isPending ? 'Creating…' : 'Create Ticket'}
        </Button>
      </Modal>
    </div>
  );
}
