import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, ErrorBanner } from '../../components/DataTable';
import { Button, Field, SelectInput, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface Service { id: string; name: string; price: string }
interface ServiceOrder { id: string; quantity: number; totalAmount: string; chargedToRoom: boolean; service: { name: string }; room: { roomNumber: string } | null }
interface RoomOption { id: string; roomNumber: string; status: string; guestName: string | null }

export function ServicesPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'orders' | 'catalog'>('orders');
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [catalogForm, setCatalogForm] = useState({ name: '', price: '' });
  const [orderForm, setOrderForm] = useState({ serviceId: '', quantity: 1, chargeToRoom: false, roomId: '' });

  const { data: catalog } = useQuery({
    queryKey: ['services-catalog', activeProperty?.id],
    queryFn: async () => (await api.get<Service[]>(`/properties/${activeProperty!.id}/services`)).data,
    enabled: !!activeProperty,
  });

  const { data: orders, isLoading } = useQuery({
    queryKey: ['service-orders', activeProperty?.id],
    queryFn: async () => (await api.get<ServiceOrder[]>(`/properties/${activeProperty!.id}/service-orders`)).data,
    enabled: !!activeProperty,
  });

  const { data: roomMap } = useQuery({
    queryKey: ['room-map', activeProperty?.id],
    queryFn: async () => (await api.get<RoomOption[]>(`/properties/${activeProperty!.id}/rooms/map`)).data,
    enabled: !!activeProperty && orderForm.chargeToRoom,
  });
  const occupiedRooms = roomMap?.filter((r) => r.status === 'OCCUPIED');

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['services-catalog', activeProperty?.id] });
    queryClient.invalidateQueries({ queryKey: ['service-orders', activeProperty?.id] });
  };

  const createCatalogMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/services`, { ...catalogForm, price: Number(catalogForm.price) }),
    onSuccess: () => { invalidate(); setCatalogModalOpen(false); setCatalogForm({ name: '', price: '' }); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const createOrderMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/service-orders`, {
        serviceId: orderForm.serviceId,
        quantity: orderForm.quantity,
        chargeToRoom: orderForm.chargeToRoom,
        roomId: orderForm.chargeToRoom ? orderForm.roomId : undefined,
      }),
    onSuccess: () => { invalidate(); setOrderModalOpen(false); setOrderForm({ serviceId: '', quantity: 1, chargeToRoom: false, roomId: '' }); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader
        title="Other Services"
        action={tab === 'orders'
          ? <Button onClick={() => setOrderModalOpen(true)} disabled={!catalog?.length}>New Order</Button>
          : <Button onClick={() => setCatalogModalOpen(true)}>New Service</Button>}
      />

      <div className="flex gap-1 border-b border-slate-200 mb-4">
        {(['orders', 'catalog'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px capitalize ${tab === t ? 'border-brand text-brand' : 'border-transparent text-slate-500'}`}>
            {t === 'catalog' ? 'Catalog' : 'Orders'}
          </button>
        ))}
      </div>

      {tab === 'orders' ? (
        <DataTable<ServiceOrder>
          rows={orders}
          isLoading={isLoading}
          keyFn={(o) => o.id}
          emptyMessage="No service orders yet."
          columns={[
            { header: 'Service', render: (o) => o.service.name },
            { header: 'Room', render: (o) => o.room?.roomNumber ?? '—' },
            { header: 'Qty', render: (o) => o.quantity },
            { header: 'Total', render: (o) => `GH₵${Number(o.totalAmount).toFixed(2)}` },
            { header: 'Charged to room', render: (o) => (o.chargedToRoom ? 'Yes' : 'No') },
          ]}
        />
      ) : (
        <DataTable<Service>
          rows={catalog}
          keyFn={(s) => s.id}
          emptyMessage="No services configured yet."
          columns={[
            { header: 'Name', render: (s) => s.name },
            { header: 'Price', render: (s) => `GH₵${Number(s.price).toFixed(2)}` },
          ]}
        />
      )}

      <Modal open={catalogModalOpen} onClose={() => setCatalogModalOpen(false)} title="New Service">
        {error && <ErrorBanner message={error} />}
        <Field label="Name"><TextInput value={catalogForm.name} onChange={(e) => setCatalogForm({ ...catalogForm, name: e.target.value })} placeholder="e.g. Airport Pickup" required /></Field>
        <Field label="Price"><TextInput type="number" min={0} step="0.01" value={catalogForm.price} onChange={(e) => setCatalogForm({ ...catalogForm, price: e.target.value })} required /></Field>
        <Button onClick={() => createCatalogMutation.mutate()} disabled={createCatalogMutation.isPending || !catalogForm.name || !catalogForm.price}>
          {createCatalogMutation.isPending ? 'Creating…' : 'Create Service'}
        </Button>
      </Modal>

      <Modal open={orderModalOpen} onClose={() => setOrderModalOpen(false)} title="New Service Order">
        {error && <ErrorBanner message={error} />}
        <Field label="Service">
          <SelectInput value={orderForm.serviceId} onChange={(e) => setOrderForm({ ...orderForm, serviceId: e.target.value })} required>
            <option value="">Select…</option>
            {catalog?.map((s) => <option key={s.id} value={s.id}>{s.name} — GH₵{Number(s.price).toFixed(2)}</option>)}
          </SelectInput>
        </Field>
        <Field label="Quantity">
          <TextInput type="number" min={1} value={orderForm.quantity} onChange={(e) => setOrderForm({ ...orderForm, quantity: Number(e.target.value) })} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-700 mb-3">
          <input type="checkbox" checked={orderForm.chargeToRoom} onChange={(e) => setOrderForm({ ...orderForm, chargeToRoom: e.target.checked })} />
          Charge to a guest's room
        </label>
        {orderForm.chargeToRoom && (
          <Field label="Room">
            <SelectInput value={orderForm.roomId} onChange={(e) => setOrderForm({ ...orderForm, roomId: e.target.value })} required>
              <option value="">Select an occupied room…</option>
              {occupiedRooms?.map((r) => <option key={r.id} value={r.id}>Room {r.roomNumber}{r.guestName ? ` — ${r.guestName}` : ''}</option>)}
            </SelectInput>
          </Field>
        )}
        <Button
          onClick={() => createOrderMutation.mutate()}
          disabled={createOrderMutation.isPending || !orderForm.serviceId || (orderForm.chargeToRoom && !orderForm.roomId)}
        >
          {createOrderMutation.isPending ? 'Creating…' : 'Create Order'}
        </Button>
      </Modal>
    </div>
  );
}
