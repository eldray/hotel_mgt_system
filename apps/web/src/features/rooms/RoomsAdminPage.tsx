import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, TextInput, SelectInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface Room {
  id: string;
  roomNumber: string;
  floor: string | null;
  status: string;
  roomType: { id: string; name: string };
}
interface RoomType {
  id: string;
  name: string;
}

const STATUS_TONE: Record<string, 'positive' | 'info' | 'warning' | 'negative' | 'neutral'> = {
  AVAILABLE: 'positive',
  OCCUPIED: 'info',
  RESERVED: 'warning',
  DIRTY: 'warning',
  CLEANING: 'warning',
  CLEAN: 'positive',
  INSPECTED: 'positive',
  OUT_OF_SERVICE: 'neutral',
  OUT_OF_ORDER: 'negative',
  MAINTENANCE: 'negative',
};

export function RoomsAdminPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ roomNumber: '', floor: '', roomTypeId: '' });

  const { data: rooms, isLoading } = useQuery({
    queryKey: ['rooms-admin', activeProperty?.id],
    queryFn: async () => (await api.get<Room[]>(`/properties/${activeProperty!.id}/rooms`)).data,
    enabled: !!activeProperty,
  });

  const { data: roomTypes } = useQuery({
    queryKey: ['room-types', activeProperty?.id],
    queryFn: async () => (await api.get<RoomType[]>(`/properties/${activeProperty!.id}/room-types`)).data,
    enabled: !!activeProperty,
  });

  const createMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/rooms`, form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rooms-admin', activeProperty?.id] });
      queryClient.invalidateQueries({ queryKey: ['room-map', activeProperty?.id] });
      setModalOpen(false);
      setForm({ roomNumber: '', floor: '', roomTypeId: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader
        title="Rooms"
        description="Every physical room at this property."
        action={
          <Button onClick={() => setModalOpen(true)} disabled={!roomTypes?.length}>
            New Room
          </Button>
        }
      />

      {!roomTypes?.length && !isLoading && (
        <div className="mb-4 text-sm text-amber-700 bg-amber-50 rounded-md px-3 py-2">
          Create a room type first before adding rooms.
        </div>
      )}

      <DataTable<Room>
        rows={rooms}
        isLoading={isLoading}
        keyFn={(r) => r.id}
        emptyMessage="No rooms yet."
        columns={[
          { header: 'Room #', render: (r) => <span className="font-medium text-slate-900">{r.roomNumber}</span> },
          { header: 'Floor', render: (r) => r.floor ?? '—' },
          { header: 'Type', render: (r) => r.roomType.name },
          { header: 'Status', render: (r) => <StatusPill label={r.status} tone={STATUS_TONE[r.status]} /> },
        ]}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Room">
        {error && <ErrorBanner message={error} />}
        <Field label="Room number">
          <TextInput value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} required />
        </Field>
        <Field label="Floor">
          <TextInput value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} />
        </Field>
        <Field label="Room type">
          <SelectInput value={form.roomTypeId} onChange={(e) => setForm({ ...form, roomTypeId: e.target.value })} required>
            <option value="">Select a room type…</option>
            {roomTypes?.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.roomNumber || !form.roomTypeId}>
          {createMutation.isPending ? 'Creating…' : 'Create Room'}
        </Button>
      </Modal>
    </div>
  );
}
