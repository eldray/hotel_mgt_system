import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, SelectInput, TextArea } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface Task {
  id: string;
  taskType: string;
  priority: string;
  status: string;
  notes: string | null;
  room: { roomNumber: string };
}
interface Room {
  id: string;
  roomNumber: string;
}

const TASK_TYPES = ['CLEAN', 'CHANGE_LINEN', 'REPLACE_TOWELS', 'RESTOCK_AMENITIES', 'DEEP_CLEAN', 'INSPECT'];

export function HousekeepingPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ roomId: '', taskType: 'CLEAN', priority: 'NORMAL', notes: '' });

  const { data: tasks, isLoading } = useQuery({
    queryKey: ['housekeeping-tasks', activeProperty?.id, statusFilter],
    queryFn: async () =>
      (await api.get<Task[]>(`/properties/${activeProperty!.id}/housekeeping-tasks`, { params: statusFilter ? { status: statusFilter } : {} })).data,
    enabled: !!activeProperty,
  });

  const { data: rooms } = useQuery({
    queryKey: ['rooms-admin', activeProperty?.id],
    queryFn: async () => (await api.get<Room[]>(`/properties/${activeProperty!.id}/rooms`)).data,
    enabled: !!activeProperty,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['housekeeping-tasks', activeProperty?.id] });
    queryClient.invalidateQueries({ queryKey: ['room-map', activeProperty?.id] });
  };

  const createMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/housekeeping-tasks`, form),
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      setForm({ roomId: '', taskType: 'CLEAN', priority: 'NORMAL', notes: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const actionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'start' | 'complete' | 'verify' }) =>
      api.post(`/properties/${activeProperty!.id}/housekeeping-tasks/${id}/${action}`),
    onSuccess: invalidate,
    onError: (err) => alert(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Housekeeping" action={<Button onClick={() => setModalOpen(true)}>New Task</Button>} />

      <div className="mb-4">
        <SelectInput value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="max-w-xs">
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMPLETED">Completed</option>
          <option value="VERIFIED">Verified</option>
        </SelectInput>
      </div>

      <DataTable<Task>
        rows={tasks}
        isLoading={isLoading}
        keyFn={(t) => t.id}
        emptyMessage="No housekeeping tasks."
        columns={[
          { header: 'Room', render: (t) => t.room.roomNumber },
          { header: 'Task', render: (t) => t.taskType.replace(/_/g, ' ') },
          { header: 'Priority', render: (t) => <StatusPill label={t.priority} tone={t.priority === 'HIGH' ? 'negative' : t.priority === 'LOW' ? 'neutral' : 'warning'} /> },
          { header: 'Status', render: (t) => <StatusPill label={t.status} tone={t.status === 'VERIFIED' ? 'positive' : t.status === 'PENDING' ? 'neutral' : 'info'} /> },
          {
            header: '',
            render: (t) => {
              if (t.status === 'PENDING') return <Button variant="secondary" onClick={() => actionMutation.mutate({ id: t.id, action: 'start' })}>Start</Button>;
              if (t.status === 'IN_PROGRESS') return <Button variant="secondary" onClick={() => actionMutation.mutate({ id: t.id, action: 'complete' })}>Complete</Button>;
              if (t.status === 'COMPLETED') return <Button variant="secondary" onClick={() => actionMutation.mutate({ id: t.id, action: 'verify' })}>Verify</Button>;
              return null;
            },
          },
        ]}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Housekeeping Task">
        {error && <ErrorBanner message={error} />}
        <Field label="Room">
          <SelectInput value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })} required>
            <option value="">Select…</option>
            {rooms?.map((r) => <option key={r.id} value={r.id}>{r.roomNumber}</option>)}
          </SelectInput>
        </Field>
        <Field label="Task type">
          <SelectInput value={form.taskType} onChange={(e) => setForm({ ...form, taskType: e.target.value })}>
            {TASK_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
          </SelectInput>
        </Field>
        <Field label="Priority">
          <SelectInput value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            <option value="LOW">Low</option>
            <option value="NORMAL">Normal</option>
            <option value="HIGH">High</option>
          </SelectInput>
        </Field>
        <Field label="Notes">
          <TextArea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
        <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.roomId}>
          {createMutation.isPending ? 'Creating…' : 'Create Task'}
        </Button>
      </Modal>
    </div>
  );
}
