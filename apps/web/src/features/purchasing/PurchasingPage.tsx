import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, SelectInput, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';
import type { Supplier } from '../suppliers/SuppliersPage';

interface POItem {
  inventoryItemId: string;
  quantity: number;
  unitCost: number;
}
interface PurchaseOrder {
  id: string;
  status: string;
  orderedAt: string;
  supplier: { name: string };
  items: { quantity: string; unitCost: string }[];
}
interface InventoryItemOption {
  id: string;
  name: string;
  unit: string;
}

const NEXT_ACTIONS: Record<string, { action: string; label: string; variant: 'secondary' | 'danger' }[]> = {
  DRAFT: [{ action: 'submit', label: 'Submit', variant: 'secondary' }, { action: 'cancel', label: 'Cancel', variant: 'danger' }],
  SUBMITTED: [{ action: 'approve', label: 'Approve', variant: 'secondary' }, { action: 'cancel', label: 'Cancel', variant: 'danger' }],
  APPROVED: [{ action: 'receive', label: 'Receive Goods', variant: 'secondary' }, { action: 'cancel', label: 'Cancel', variant: 'danger' }],
};

export function PurchasingPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState('');
  const [items, setItems] = useState<POItem[]>([{ inventoryItemId: '', quantity: 1, unitCost: 0 }]);

  const { data: orders, isLoading } = useQuery({
    queryKey: ['purchase-orders', activeProperty?.id],
    queryFn: async () => (await api.get<PurchaseOrder[]>(`/properties/${activeProperty!.id}/purchase-orders`)).data,
    enabled: !!activeProperty,
  });

  const { data: suppliers } = useQuery({
    queryKey: ['suppliers', activeProperty?.id],
    queryFn: async () => (await api.get<Supplier[]>(`/properties/${activeProperty!.id}/suppliers`)).data,
    enabled: !!activeProperty,
  });

  const { data: inventoryItems } = useQuery({
    queryKey: ['inventory-items', activeProperty?.id, false],
    queryFn: async () => (await api.get<InventoryItemOption[]>(`/properties/${activeProperty!.id}/inventory-items`)).data,
    enabled: !!activeProperty,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['purchase-orders', activeProperty?.id] });
    queryClient.invalidateQueries({ queryKey: ['inventory-items', activeProperty?.id] });
  };

  const createMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/purchase-orders`, { supplierId, items }),
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      setSupplierId('');
      setItems([{ inventoryItemId: '', quantity: 1, unitCost: 0 }]);
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const actionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: string }) =>
      api.post(`/properties/${activeProperty!.id}/purchase-orders/${id}/${action}`, {}),
    onSuccess: invalidate,
    onError: (err) => alert(apiErrorMessage(err)),
  });

  function updateItem(index: number, patch: Partial<POItem>) {
    setItems(items.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  function poTotal(order: PurchaseOrder) {
    return order.items.reduce((sum, i) => sum + Number(i.quantity) * Number(i.unitCost), 0);
  }

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader
        title="Purchase Orders"
        action={<Button onClick={() => setModalOpen(true)} disabled={!suppliers?.length || !inventoryItems?.length}>New Purchase Order</Button>}
      />
      {(!suppliers?.length || !inventoryItems?.length) && !isLoading && (
        <p className="text-sm text-amber-700 bg-amber-50 rounded-md px-3 py-2 mb-4">
          You need at least one supplier and one inventory item before creating a purchase order.
        </p>
      )}

      <DataTable<PurchaseOrder>
        rows={orders}
        isLoading={isLoading}
        keyFn={(o) => o.id}
        emptyMessage="No purchase orders yet."
        columns={[
          { header: 'Supplier', render: (o) => o.supplier.name },
          { header: 'Ordered', render: (o) => new Date(o.orderedAt).toLocaleDateString() },
          { header: 'Items', render: (o) => o.items.length },
          { header: 'Total', render: (o) => `GH₵${poTotal(o).toFixed(2)}` },
          { header: 'Status', render: (o) => <StatusPill label={o.status} tone={o.status === 'RECEIVED' ? 'positive' : o.status === 'CANCELLED' ? 'negative' : 'warning'} /> },
          {
            header: '',
            render: (o) => (
              <div className="flex gap-1.5">
                {(NEXT_ACTIONS[o.status] ?? []).map((a) => (
                  <Button key={a.action} variant={a.variant} onClick={() => actionMutation.mutate({ id: o.id, action: a.action })}>
                    {a.label}
                  </Button>
                ))}
              </div>
            ),
          },
        ]}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Purchase Order">
        {error && <ErrorBanner message={error} />}
        <Field label="Supplier">
          <SelectInput value={supplierId} onChange={(e) => setSupplierId(e.target.value)} required>
            <option value="">Select…</option>
            {suppliers?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </SelectInput>
        </Field>

        <label className="block text-sm font-medium text-slate-700 mb-2">Items</label>
        {items.map((item, i) => (
          <div key={i} className="grid grid-cols-[1fr_80px_100px_auto] gap-2 mb-2 items-center">
            <SelectInput value={item.inventoryItemId} onChange={(e) => updateItem(i, { inventoryItemId: e.target.value })}>
              <option value="">Item…</option>
              {inventoryItems?.map((ii) => <option key={ii.id} value={ii.id}>{ii.name}</option>)}
            </SelectInput>
            <TextInput type="number" min={1} placeholder="Qty" value={item.quantity} onChange={(e) => updateItem(i, { quantity: Number(e.target.value) })} />
            <TextInput type="number" min={0} step="0.01" placeholder="Unit cost" value={item.unitCost} onChange={(e) => updateItem(i, { unitCost: Number(e.target.value) })} />
            <button
              type="button"
              className="text-slate-400 hover:text-red-500 text-sm"
              onClick={() => setItems(items.filter((_, idx) => idx !== i))}
              disabled={items.length === 1}
            >
              ✕
            </button>
          </div>
        ))}
        <button
          type="button"
          className="text-xs text-brand hover:text-brand-dark mb-4"
          onClick={() => setItems([...items, { inventoryItemId: '', quantity: 1, unitCost: 0 }])}
        >
          + Add item
        </button>

        <Button
          onClick={() => createMutation.mutate()}
          disabled={createMutation.isPending || !supplierId || items.some((i) => !i.inventoryItemId)}
        >
          {createMutation.isPending ? 'Creating…' : 'Create Purchase Order'}
        </Button>
      </Modal>
    </div>
  );
}
