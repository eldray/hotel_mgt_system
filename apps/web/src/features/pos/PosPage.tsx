import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, SelectInput, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

type Department = 'RESTAURANT' | 'BAR';
type SubTab = 'orders' | 'menu' | 'tables';

interface MenuItem { id: string; name: string; category: string; price: string; department: Department }
interface Table { id: string; label: string; status: string; department: Department }
interface OrderItem { menuItem: { name: string }; quantity: number; unitPrice: string }
interface Order {
  id: string; department: Department; status: string; table: { label: string } | null;
  items: OrderItem[]; createdAt: string;
}

const ORDER_STATUS_FLOW: Record<string, string[]> = {
  OPEN: ['SENT_TO_KITCHEN', 'CANCELLED'],
  SENT_TO_KITCHEN: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['SERVED'],
};

function orderTotal(order: Order) {
  return order.items.reduce((sum, i) => sum + i.quantity * Number(i.unitPrice), 0);
}

export function PosPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [department, setDepartment] = useState<Department>('RESTAURANT');
  const [subTab, setSubTab] = useState<SubTab>('orders');
  const [error, setError] = useState<string | null>(null);

  // Menu item creation
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [menuForm, setMenuForm] = useState({ category: '', name: '', price: '' });

  // Table creation
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [tableForm, setTableForm] = useState({ label: '', seatCount: 2 });

  // Order creation
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderTableId, setOrderTableId] = useState('');
  const [orderLines, setOrderLines] = useState<{ menuItemId: string; quantity: number }[]>([{ menuItemId: '', quantity: 1 }]);

  // Settlement
  const [settleTarget, setSettleTarget] = useState<Order | null>(null);
  const [settleForm, setSettleForm] = useState({ method: 'CASH', roomId: '' });

  const { data: roomMap } = useQuery({
    queryKey: ['room-map', activeProperty?.id],
    queryFn: async () => (await api.get<{ id: string; roomNumber: string; status: string; guestName: string | null }[]>(`/properties/${activeProperty!.id}/rooms/map`)).data,
    enabled: !!activeProperty && !!settleTarget,
  });
  const occupiedRooms = roomMap?.filter((r) => r.status === 'OCCUPIED');

  const invalidateAll = () => {
    ['pos-orders', 'menu-items', 'pos-tables'].forEach((k) =>
      queryClient.invalidateQueries({ queryKey: [k, activeProperty?.id] }),
    );
  };

  const { data: orders, isLoading: ordersLoading } = useQuery({
    queryKey: ['pos-orders', activeProperty?.id],
    queryFn: async () => (await api.get<Order[]>(`/properties/${activeProperty!.id}/pos-orders`)).data,
    enabled: !!activeProperty,
  });

  const { data: menuItems } = useQuery({
    queryKey: ['menu-items', activeProperty?.id],
    queryFn: async () => (await api.get<MenuItem[]>(`/properties/${activeProperty!.id}/menu-items`)).data,
    enabled: !!activeProperty,
  });

  const { data: tables } = useQuery({
    queryKey: ['pos-tables', activeProperty?.id],
    queryFn: async () => (await api.get<Table[]>(`/properties/${activeProperty!.id}/pos-tables`)).data,
    enabled: !!activeProperty,
  });

  const departmentMenuItems = menuItems?.filter((m) => m.department === department);
  const departmentTables = tables?.filter((t) => t.department === department);
  const departmentOrders = orders?.filter((o) => o.department === department);

  const createMenuItemMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/menu-items`, { ...menuForm, department, price: Number(menuForm.price) }),
    onSuccess: () => { invalidateAll(); setMenuModalOpen(false); setMenuForm({ category: '', name: '', price: '' }); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const createTableMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/pos-tables`, { ...tableForm, department }),
    onSuccess: () => { invalidateAll(); setTableModalOpen(false); setTableForm({ label: '', seatCount: 2 }); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const createOrderMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/pos-orders`, {
        department,
        tableId: orderTableId || undefined,
        items: orderLines.filter((l) => l.menuItemId),
      }),
    onSuccess: () => { invalidateAll(); setOrderModalOpen(false); setOrderTableId(''); setOrderLines([{ menuItemId: '', quantity: 1 }]); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      api.post(`/properties/${activeProperty!.id}/pos-orders/${id}/status`, { status }),
    onSuccess: invalidateAll,
    onError: (err) => alert(apiErrorMessage(err)),
  });

  const settleMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/pos-orders/${settleTarget!.id}/settle`, {
        method: settleForm.method,
        roomId: settleForm.method === 'ROOM_CHARGE' ? settleForm.roomId : undefined,
      }),
    onSuccess: () => { invalidateAll(); setSettleTarget(null); setSettleForm({ method: 'CASH', roomId: '' }); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Restaurant & Bar" />

      <div className="flex items-center justify-between mb-4">
        <div className="flex gap-1 border border-slate-200 rounded-md p-0.5 bg-white w-fit">
          {(['RESTAURANT', 'BAR'] as Department[]).map((d) => (
            <button
              key={d}
              onClick={() => setDepartment(d)}
              className={`px-3 py-1.5 text-sm rounded ${department === d ? 'bg-brand text-white' : 'text-slate-600'}`}
            >
              {d === 'RESTAURANT' ? 'Restaurant' : 'Bar'}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {subTab === 'orders' && <Button onClick={() => setOrderModalOpen(true)} disabled={!departmentMenuItems?.length}>New Order</Button>}
          {subTab === 'menu' && <Button onClick={() => setMenuModalOpen(true)}>New Menu Item</Button>}
          {subTab === 'tables' && <Button onClick={() => setTableModalOpen(true)}>New Table</Button>}
        </div>
      </div>

      <div className="flex gap-1 border-b border-slate-200 mb-4">
        {(['orders', 'menu', 'tables'] as SubTab[]).map((t) => (
          <button
            key={t}
            onClick={() => setSubTab(t)}
            className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px capitalize ${subTab === t ? 'border-brand text-brand' : 'border-transparent text-slate-500'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {subTab === 'orders' && (
        <DataTable<Order>
          rows={departmentOrders}
          isLoading={ordersLoading}
          keyFn={(o) => o.id}
          emptyMessage="No orders yet."
          columns={[
            { header: 'Table', render: (o) => o.table?.label ?? 'Takeaway' },
            { header: 'Items', render: (o) => o.items.map((i) => `${i.quantity}× ${i.menuItem.name}`).join(', ') },
            { header: 'Total', render: (o) => `GH₵${orderTotal(o).toFixed(2)}` },
            { header: 'Status', render: (o) => <StatusPill label={o.status} tone={o.status === 'BILLED' ? 'positive' : o.status === 'CANCELLED' ? 'negative' : 'info'} /> },
            {
              header: '',
              render: (o) => (
                <div className="flex gap-1.5">
                  {(ORDER_STATUS_FLOW[o.status] ?? []).map((s) => (
                    <Button key={s} variant="secondary" onClick={() => statusMutation.mutate({ id: o.id, status: s })}>
                      {s.replace(/_/g, ' ')}
                    </Button>
                  ))}
                  {o.status === 'SERVED' && <Button onClick={() => setSettleTarget(o)}>Settle</Button>}
                </div>
              ),
            },
          ]}
        />
      )}

      {subTab === 'menu' && (
        <DataTable<MenuItem>
          rows={departmentMenuItems}
          keyFn={(m) => m.id}
          emptyMessage="No menu items yet."
          columns={[
            { header: 'Name', render: (m) => m.name },
            { header: 'Category', render: (m) => m.category },
            { header: 'Price', render: (m) => `GH₵${Number(m.price).toFixed(2)}` },
          ]}
        />
      )}

      {subTab === 'tables' && (
        <DataTable<Table>
          rows={departmentTables}
          keyFn={(t) => t.id}
          emptyMessage="No tables yet."
          columns={[
            { header: 'Label', render: (t) => t.label },
            { header: 'Status', render: (t) => <StatusPill label={t.status} tone={t.status === 'AVAILABLE' ? 'positive' : 'info'} /> },
          ]}
        />
      )}

      <Modal open={menuModalOpen} onClose={() => setMenuModalOpen(false)} title={`New ${department === 'RESTAURANT' ? 'Restaurant' : 'Bar'} Menu Item`}>
        {error && <ErrorBanner message={error} />}
        <Field label="Category"><TextInput value={menuForm.category} onChange={(e) => setMenuForm({ ...menuForm, category: e.target.value })} placeholder="e.g. Mains" required /></Field>
        <Field label="Name"><TextInput value={menuForm.name} onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })} required /></Field>
        <Field label="Price"><TextInput type="number" min={0} step="0.01" value={menuForm.price} onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })} required /></Field>
        <Button onClick={() => createMenuItemMutation.mutate()} disabled={createMenuItemMutation.isPending || !menuForm.name || !menuForm.price}>
          {createMenuItemMutation.isPending ? 'Creating…' : 'Create Menu Item'}
        </Button>
      </Modal>

      <Modal open={tableModalOpen} onClose={() => setTableModalOpen(false)} title="New Table">
        {error && <ErrorBanner message={error} />}
        <Field label="Label"><TextInput value={tableForm.label} onChange={(e) => setTableForm({ ...tableForm, label: e.target.value })} placeholder="e.g. T1" required /></Field>
        <Field label="Seats"><TextInput type="number" min={1} value={tableForm.seatCount} onChange={(e) => setTableForm({ ...tableForm, seatCount: Number(e.target.value) })} /></Field>
        <Button onClick={() => createTableMutation.mutate()} disabled={createTableMutation.isPending || !tableForm.label}>
          {createTableMutation.isPending ? 'Creating…' : 'Create Table'}
        </Button>
      </Modal>

      <Modal open={orderModalOpen} onClose={() => setOrderModalOpen(false)} title="New Order">
        {error && <ErrorBanner message={error} />}
        <Field label="Table (optional — leave blank for takeaway)">
          <SelectInput value={orderTableId} onChange={(e) => setOrderTableId(e.target.value)}>
            <option value="">Takeaway</option>
            {departmentTables?.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </SelectInput>
        </Field>
        <label className="block text-sm font-medium text-slate-700 mb-2">Items</label>
        {orderLines.map((line, i) => (
          <div key={i} className="grid grid-cols-[1fr_70px_auto] gap-2 mb-2">
            <SelectInput value={line.menuItemId} onChange={(e) => setOrderLines(orderLines.map((l, idx) => idx === i ? { ...l, menuItemId: e.target.value } : l))}>
              <option value="">Item…</option>
              {departmentMenuItems?.map((m) => <option key={m.id} value={m.id}>{m.name} — GH₵{Number(m.price).toFixed(2)}</option>)}
            </SelectInput>
            <TextInput type="number" min={1} value={line.quantity} onChange={(e) => setOrderLines(orderLines.map((l, idx) => idx === i ? { ...l, quantity: Number(e.target.value) } : l))} />
            <button className="text-slate-400 hover:text-red-500" onClick={() => setOrderLines(orderLines.filter((_, idx) => idx !== i))} disabled={orderLines.length === 1}>✕</button>
          </div>
        ))}
        <button className="text-xs text-brand hover:text-brand-dark mb-4" onClick={() => setOrderLines([...orderLines, { menuItemId: '', quantity: 1 }])}>+ Add item</button>
        <Button onClick={() => createOrderMutation.mutate()} disabled={createOrderMutation.isPending || orderLines.every((l) => !l.menuItemId)}>
          {createOrderMutation.isPending ? 'Creating…' : 'Create Order'}
        </Button>
      </Modal>

      <Modal open={!!settleTarget} onClose={() => setSettleTarget(null)} title="Settle Order">
        {error && <ErrorBanner message={error} />}
        {settleTarget && <p className="text-sm text-slate-600 mb-3">Total: GH₵{orderTotal(settleTarget).toFixed(2)}</p>}
        <Field label="Payment method">
          <SelectInput value={settleForm.method} onChange={(e) => setSettleForm({ ...settleForm, method: e.target.value })}>
            <option value="CASH">Cash</option>
            <option value="CARD">Card</option>
            <option value="MOBILE_MONEY">Mobile Money</option>
            <option value="ROOM_CHARGE">Charge to Room</option>
          </SelectInput>
        </Field>
        {settleForm.method === 'ROOM_CHARGE' && (
          <Field label="Room">
            <SelectInput value={settleForm.roomId} onChange={(e) => setSettleForm({ ...settleForm, roomId: e.target.value })} required>
              <option value="">Select an occupied room…</option>
              {occupiedRooms?.map((r) => (
                <option key={r.id} value={r.id}>Room {r.roomNumber}{r.guestName ? ` — ${r.guestName}` : ''}</option>
              ))}
            </SelectInput>
            {occupiedRooms?.length === 0 && <p className="text-xs text-amber-600 mt-1">No occupied rooms right now.</p>}
          </Field>
        )}
        <Button onClick={() => settleMutation.mutate()} disabled={settleMutation.isPending || (settleForm.method === 'ROOM_CHARGE' && !settleForm.roomId)}>
          {settleMutation.isPending ? 'Settling…' : 'Settle'}
        </Button>
      </Modal>
    </div>
  );
}
