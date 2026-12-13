import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, TextInput, SelectInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface Expense {
  id: string;
  category: string;
  description: string;
  amount: string;
  paymentMethod: string;
  status: string;
  incurredAt: string;
}

const CATEGORIES = ['UTILITIES', 'SALARIES', 'FOOD_SUPPLIES', 'REPAIRS', 'FUEL', 'INTERNET', 'CLEANING', 'TRANSPORT', 'MARKETING', 'MAINTENANCE', 'OFFICE', 'TAXES', 'OTHER'];
const PAYMENT_METHODS = ['CASH', 'MOBILE_MONEY', 'CARD', 'BANK_TRANSFER', 'OTHER'];

export function ExpensesPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ category: 'OTHER', description: '', amount: '', paymentMethod: 'CASH', reference: '' });

  const { data: expenses, isLoading } = useQuery({
    queryKey: ['expenses', activeProperty?.id, statusFilter],
    queryFn: async () =>
      (await api.get<Expense[]>(`/properties/${activeProperty!.id}/expenses`, { params: statusFilter ? { status: statusFilter } : {} })).data,
    enabled: !!activeProperty,
  });

  const createMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/expenses`, { ...form, amount: Number(form.amount) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses', activeProperty?.id] });
      setModalOpen(false);
      setForm({ category: 'OTHER', description: '', amount: '', paymentMethod: 'CASH', reference: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const decisionMutation = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: 'APPROVED' | 'REJECTED' }) =>
      api.post(`/properties/${activeProperty!.id}/expenses/${id}/decision`, { decision }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['expenses', activeProperty?.id] }),
    onError: (err) => alert(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Expenses" action={<Button onClick={() => setModalOpen(true)}>New Expense</Button>} />

      <div className="mb-4">
        <SelectInput value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="max-w-xs">
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </SelectInput>
      </div>

      <DataTable<Expense>
        rows={expenses}
        isLoading={isLoading}
        keyFn={(e) => e.id}
        emptyMessage="No expenses recorded yet."
        columns={[
          { header: 'Date', render: (e) => new Date(e.incurredAt).toLocaleDateString() },
          { header: 'Category', render: (e) => e.category.replace(/_/g, ' ') },
          { header: 'Description', render: (e) => e.description },
          { header: 'Amount', render: (e) => `GH₵${Number(e.amount).toFixed(2)}` },
          { header: 'Method', render: (e) => e.paymentMethod.replace(/_/g, ' ') },
          {
            header: 'Status',
            render: (e) => <StatusPill label={e.status} tone={e.status === 'APPROVED' ? 'positive' : e.status === 'REJECTED' ? 'negative' : 'warning'} />,
          },
          {
            header: '',
            render: (e) =>
              e.status === 'PENDING' ? (
                <div className="flex gap-1.5">
                  <Button variant="secondary" onClick={() => decisionMutation.mutate({ id: e.id, decision: 'APPROVED' })}>Approve</Button>
                  <Button variant="danger" onClick={() => decisionMutation.mutate({ id: e.id, decision: 'REJECTED' })}>Reject</Button>
                </div>
              ) : null,
          },
        ]}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Expense">
        {error && <ErrorBanner message={error} />}
        <Field label="Category">
          <SelectInput value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
          </SelectInput>
        </Field>
        <Field label="Description">
          <TextInput value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount">
            <TextInput type="number" min={0} step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          </Field>
          <Field label="Payment method">
            <SelectInput value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m.replace(/_/g, ' ')}</option>)}
            </SelectInput>
          </Field>
        </div>
        <Field label="Reference (optional)">
          <TextInput value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
        </Field>
        <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.description || !form.amount}>
          {createMutation.isPending ? 'Submitting…' : 'Submit Expense'}
        </Button>
      </Modal>
    </div>
  );
}
