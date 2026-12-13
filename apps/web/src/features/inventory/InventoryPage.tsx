import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, SelectInput, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';
import type { Supplier } from '../suppliers/SuppliersPage';

interface Item {
  id: string;
  name: string;
  category: string;
  unit: string;
  currentStock: string;
  minStock: string;
  costPrice: string;
}

const CATEGORIES = ['FOOD', 'BEVERAGES', 'CLEANING_SUPPLIES', 'TOILETRIES', 'LINEN', 'GUEST_AMENITIES', 'MAINTENANCE_MATERIALS', 'OFFICE_SUPPLIES', 'RESTAURANT_SUPPLIES', 'BAR_SUPPLIES'];
const MOVEMENT_TYPES = ['STOCK_IN', 'STOCK_OUT', 'DAMAGED', 'EXPIRED', 'ADJUSTMENT', 'TRANSFER'];

export function InventoryPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [movementTarget, setMovementTarget] = useState<Item | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState({ name: '', category: 'FOOD', unit: '', costPrice: '', minStock: '', supplierId: '' });
  const [movementForm, setMovementForm] = useState({ type: 'STOCK_IN', quantity: '', reference: '' });

  const { data: items, isLoading } = useQuery({
    queryKey: ['inventory-items', activeProperty?.id, lowStockOnly],
    queryFn: async () =>
      (await api.get<Item[]>(`/properties/${activeProperty!.id}/inventory-items${lowStockOnly ? '/low-stock' : ''}`)).data,
    enabled: !!activeProperty,
  });

  const { data: suppliers } = useQuery({
    queryKey: ['suppliers', activeProperty?.id],
    queryFn: async () => (await api.get<Supplier[]>(`/properties/${activeProperty!.id}/suppliers`)).data,
    enabled: !!activeProperty,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['inventory-items', activeProperty?.id] });

  const createMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/inventory-items`, {
        ...itemForm,
        costPrice: Number(itemForm.costPrice),
        minStock: itemForm.minStock ? Number(itemForm.minStock) : undefined,
        supplierId: itemForm.supplierId || undefined,
      }),
    onSuccess: () => {
      invalidate();
      setCreateModalOpen(false);
      setItemForm({ name: '', category: 'FOOD', unit: '', costPrice: '', minStock: '', supplierId: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const movementMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/inventory-items/${movementTarget!.id}/movements`, {
        ...movementForm,
        quantity: Number(movementForm.quantity),
      }),
    onSuccess: () => {
      invalidate();
      setMovementTarget(null);
      setMovementForm({ type: 'STOCK_IN', quantity: '', reference: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Inventory" action={<Button onClick={() => setCreateModalOpen(true)}>New Item</Button>} />

      <label className="flex items-center gap-2 text-sm text-slate-600 mb-4">
        <input type="checkbox" checked={lowStockOnly} onChange={(e) => setLowStockOnly(e.target.checked)} />
        Show low-stock items only
      </label>

      <DataTable<Item>
        rows={items}
        isLoading={isLoading}
        keyFn={(i) => i.id}
        emptyMessage={lowStockOnly ? 'Nothing is currently low on stock.' : 'No inventory items yet.'}
        columns={[
          { header: 'Name', render: (i) => <span className="font-medium text-slate-900">{i.name}</span> },
          { header: 'Category', render: (i) => i.category.replace(/_/g, ' ') },
          {
            header: 'Stock',
            render: (i) => (
              <span className={Number(i.currentStock) <= Number(i.minStock) ? 'text-red-600 font-medium' : ''}>
                {Number(i.currentStock)} {i.unit}
              </span>
            ),
          },
          { header: 'Min', render: (i) => `${Number(i.minStock)} ${i.unit}` },
          { header: '', render: (i) => <Button variant="secondary" onClick={() => setMovementTarget(i)}>Record Movement</Button> },
        ]}
      />

      <Modal open={createModalOpen} onClose={() => setCreateModalOpen(false)} title="New Inventory Item">
        {error && <ErrorBanner message={error} />}
        <Field label="Name">
          <TextInput value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} required />
        </Field>
        <Field label="Category">
          <SelectInput value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
          </SelectInput>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Unit">
            <TextInput value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} placeholder="e.g. pcs, pack" required />
          </Field>
          <Field label="Cost price">
            <TextInput type="number" min={0} step="0.01" value={itemForm.costPrice} onChange={(e) => setItemForm({ ...itemForm, costPrice: e.target.value })} required />
          </Field>
        </div>
        <Field label="Minimum stock (for low-stock alerts)">
          <TextInput type="number" min={0} value={itemForm.minStock} onChange={(e) => setItemForm({ ...itemForm, minStock: e.target.value })} />
        </Field>
        <Field label="Supplier (optional)">
          <SelectInput value={itemForm.supplierId} onChange={(e) => setItemForm({ ...itemForm, supplierId: e.target.value })}>
            <option value="">None</option>
            {suppliers?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </SelectInput>
        </Field>
        <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !itemForm.name || !itemForm.unit || !itemForm.costPrice}>
          {createMutation.isPending ? 'Creating…' : 'Create Item'}
        </Button>
      </Modal>

      <Modal open={!!movementTarget} onClose={() => setMovementTarget(null)} title={`Stock Movement — ${movementTarget?.name ?? ''}`}>
        {error && <ErrorBanner message={error} />}
        <p className="text-xs text-slate-500 mb-3">Current stock: {movementTarget ? Number(movementTarget.currentStock) : 0} {movementTarget?.unit}</p>
        <Field label="Type">
          <SelectInput value={movementForm.type} onChange={(e) => setMovementForm({ ...movementForm, type: e.target.value })}>
            {MOVEMENT_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
          </SelectInput>
        </Field>
        <Field label="Quantity">
          <TextInput type="number" min={0} step="0.01" value={movementForm.quantity} onChange={(e) => setMovementForm({ ...movementForm, quantity: e.target.value })} required />
        </Field>
        <Field label="Reference (optional)">
          <TextInput value={movementForm.reference} onChange={(e) => setMovementForm({ ...movementForm, reference: e.target.value })} />
        </Field>
        <Button onClick={() => movementMutation.mutate()} disabled={movementMutation.isPending || !movementForm.quantity}>
          {movementMutation.isPending ? 'Recording…' : 'Record Movement'}
        </Button>
      </Modal>
    </div>
  );
}
