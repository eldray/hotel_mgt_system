import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, SelectInput, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface LaundryOrder {
  id: string; itemDescription: string; serviceType: string; price: string; status: string;
  room: { roomNumber: string };
}
interface RoomOption { id: string; roomNumber: string; status: string; guestName: string | null }

const NEXT_STATUS: Record<string, string[]> = {
  RECEIVED: ['WASHING', 'READY'],
  WASHING: ['DRYING', 'IRONING', 'READY'],
  DRYING: ['IRONING', 'READY'],
  IRONING: ['READY'],
};

export function LaundryPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [deliverTarget, setDeliverTarget] = useState<LaundryOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ roomId: '', itemDescription: '', quantity: 1, serviceType: 'WASH', price: '' });
  const [chargeToRoom, setChargeToRoom] = useState(true);

  const { data: orders, isLoading } = useQuery({
    queryKey: ['laundry-orders', activeProperty?.id],
    queryFn: async () => (await api.get<LaundryOrder[]>(`/properties/${activeProperty!.id}/laundry-orders`)).data,
    enabled: !!activeProperty,
  });

  const { data: roomMap } = useQuery({
    queryKey: ['room-map', activeProperty?.id],
    queryFn: async () => (await api.get<RoomOption[]>(`/properties/${activeProperty!.id}/rooms/map`)).data,
    enabled: !!activeProperty,
  });
  const occupiedRooms = roomMap?.filter((r) => r.status === 'OCCUPIED');

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['laundry-orders', activeProperty?.id] });

  const createMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/laundry-orders`, { ...form, price: Number(form.price) }),
    onSuccess: () => { invalidate(); setCreateModalOpen(false); setForm({ roomId: '', itemDescription: '', quantity: 1, serviceType: 'WASH', price: '' }); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      api.post(`/properties/${activeProperty!.id}/laundry-orders/${id}/status`, { status }),
    onSuccess: invalidate,
    onError: (err) => alert(apiErrorMessage(err)),
  });

  const deliverMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/laundry-orders/${deliverTarget!.id}/deliver`, { chargeToRoom }),
    onSuccess: () => { invalidate(); setDeliverTarget(null); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Laundry" action={<Button onClick={() => setCreateModalOpen(true)} disabled={!occupiedRooms?.length}>New Order</Button>} />
      {!occupiedRooms?.length && !isLoading && (
        <p className="text-sm text-amber-700 bg-amber-50 rounded-md px-3 py-2 mb-4">No occupied rooms right now — laundry orders need a checked-in guest.</p>
      )}

      <DataTable<LaundryOrder>
        rows={orders}
        isLoading={isLoading}
        keyFn={(o) => o.id}
        emptyMessage="No laundry orders yet."
        columns={[
          { header: 'Room', render: (o) => o.room.roomNumber },
          { header: 'Item', render: (o) => o.itemDescription },
          { header: 'Service', render: (o) => o.serviceType.replace(/_/g, ' ') },
          { header: 'Price', render: (o) => `GH₵${Number(o.price).toFixed(2)}` },
          { header: 'Status', render: (o) => <StatusPill label={o.status} tone={o.status === 'DELIVERED' ? 'positive' : 'info'} /> },
          {
            header: '',
            render: (o) => (
              <div className="flex gap-1.5">
                {(NEXT_STATUS[o.status] ?? []).map((s) => (
                  <Button key={s} variant="secondary" onClick={() => statusMutation.mutate({ id: o.id, status: s })}>{s}</Button>
                ))}
                {o.status === 'READY' && <Button onClick={() => setDeliverTarget(o)}>Deliver</Button>}
              </div>
            ),
          },
        ]}
      />

      <Modal open={createModalOpen} onClose={() => setCreateModalOpen(false)} title="New Laundry Order">
        {error && <ErrorBanner message={error} />}
        <Field label="Room">
          <SelectInput value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })} required>
            <option value="">Select an occupied room…</option>
            {occupiedRooms?.map((r) => <option key={r.id} value={r.id}>Room {r.roomNumber}{r.guestName ? ` — ${r.guestName}` : ''}</option>)}
          </SelectInput>
        </Field>
        <Field label="Item description">
          <TextInput value={form.itemDescription} onChange={(e) => setForm({ ...form, itemDescription: e.target.value })} placeholder="e.g. 3 shirts, 2 trousers" required />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Quantity">
            <TextInput type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} />
          </Field>
          <Field label="Service">
            <SelectInput value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value })}>
              <option value="WASH">Wash</option>
              <option value="DRY_CLEAN">Dry Clean</option>
              <option value="IRON">Iron</option>
            </SelectInput>
          </Field>
          <Field label="Price">
            <TextInput type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
          </Field>
        </div>
        <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.roomId || !form.itemDescription || !form.price}>
          {createMutation.isPending ? 'Creating…' : 'Create Order'}
        </Button>
      </Modal>

      <Modal open={!!deliverTarget} onClose={() => setDeliverTarget(null)} title="Deliver Laundry">
        {error && <ErrorBanner message={error} />}
        <p className="text-sm text-slate-600 mb-3">{deliverTarget?.itemDescription} — GH₵{deliverTarget ? Number(deliverTarget.price).toFixed(2) : '0.00'}</p>
        <label className="flex items-center gap-2 text-sm text-slate-700 mb-4">
          <input type="checkbox" checked={chargeToRoom} onChange={(e) => setChargeToRoom(e.target.checked)} />
          Charge to room folio
        </label>
        <Button onClick={() => deliverMutation.mutate()} disabled={deliverMutation.isPending}>
          {deliverMutation.isPending ? 'Delivering…' : 'Mark Delivered'}
        </Button>
      </Modal>
    </div>
  );
}
