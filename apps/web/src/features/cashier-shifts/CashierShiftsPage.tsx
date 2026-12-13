import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface Shift {
  id: string;
  status: string;
  openingBalance: string;
  closingExpected: string | null;
  closingActual: string | null;
  variance: string | null;
  openedAt: string;
  closedAt: string | null;
}

export function CashierShiftsPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [openModalOpen, setOpenModalOpen] = useState(false);
  const [closeTarget, setCloseTarget] = useState<Shift | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openingBalance, setOpeningBalance] = useState('');
  const [closeForm, setCloseForm] = useState({ closingActual: '', varianceReason: '' });

  const { data: shifts, isLoading } = useQuery({
    queryKey: ['cashier-shifts', activeProperty?.id],
    queryFn: async () => (await api.get<Shift[]>(`/properties/${activeProperty!.id}/cashier-shifts`)).data,
    enabled: !!activeProperty,
  });

  const openMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/cashier-shifts`, { openingBalance: Number(openingBalance) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashier-shifts', activeProperty?.id] });
      setOpenModalOpen(false);
      setOpeningBalance('');
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const closeMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/cashier-shifts/${closeTarget!.id}/close`, {
        closingActual: Number(closeForm.closingActual),
        varianceReason: closeForm.varianceReason || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashier-shifts', activeProperty?.id] });
      setCloseTarget(null);
      setCloseForm({ closingActual: '', varianceReason: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;
  const hasOpenShift = shifts?.some((s) => s.status === 'OPEN');

  return (
    <div>
      <PageHeader
        title="Cashier Shifts"
        description="Open a shift before taking cash payments; close it at end of shift to reconcile."
        action={<Button onClick={() => setOpenModalOpen(true)} disabled={hasOpenShift}>Open Shift</Button>}
      />
      {hasOpenShift && <p className="text-xs text-amber-600 mb-3">You already have an open shift — close it before opening a new one.</p>}

      <DataTable<Shift>
        rows={shifts}
        isLoading={isLoading}
        keyFn={(s) => s.id}
        emptyMessage="No cashier shifts yet."
        columns={[
          { header: 'Opened', render: (s) => new Date(s.openedAt).toLocaleString() },
          { header: 'Opening', render: (s) => `GH₵${Number(s.openingBalance).toFixed(2)}` },
          { header: 'Expected', render: (s) => s.closingExpected != null ? `GH₵${Number(s.closingExpected).toFixed(2)}` : '—' },
          { header: 'Actual', render: (s) => s.closingActual != null ? `GH₵${Number(s.closingActual).toFixed(2)}` : '—' },
          {
            header: 'Variance',
            render: (s) =>
              s.variance != null ? (
                <span className={Number(s.variance) === 0 ? 'text-emerald-600' : 'text-red-600'}>
                  GH₵{Number(s.variance).toFixed(2)}
                </span>
              ) : '—',
          },
          { header: 'Status', render: (s) => <StatusPill label={s.status} tone={s.status === 'OPEN' ? 'info' : 'neutral'} /> },
          {
            header: '',
            render: (s) => s.status === 'OPEN' ? <Button variant="secondary" onClick={() => setCloseTarget(s)}>Close</Button> : null,
          },
        ]}
      />

      <Modal open={openModalOpen} onClose={() => setOpenModalOpen(false)} title="Open Cashier Shift">
        {error && <ErrorBanner message={error} />}
        <Field label="Opening cash balance">
          <TextInput type="number" min={0} step="0.01" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} required />
        </Field>
        <Button onClick={() => openMutation.mutate()} disabled={openMutation.isPending || !openingBalance}>
          {openMutation.isPending ? 'Opening…' : 'Open Shift'}
        </Button>
      </Modal>

      <Modal open={!!closeTarget} onClose={() => setCloseTarget(null)} title="Close Cashier Shift">
        {error && <ErrorBanner message={error} />}
        <p className="text-xs text-slate-500 mb-3">
          Opening balance was GH₵{closeTarget ? Number(closeTarget.openingBalance).toFixed(2) : '0.00'}. Enter what's actually in the drawer.
        </p>
        <Field label="Actual closing cash">
          <TextInput type="number" min={0} step="0.01" value={closeForm.closingActual} onChange={(e) => setCloseForm({ ...closeForm, closingActual: e.target.value })} required />
        </Field>
        <Field label="Variance reason (required only if there's a mismatch)">
          <TextInput value={closeForm.varianceReason} onChange={(e) => setCloseForm({ ...closeForm, varianceReason: e.target.value })} />
        </Field>
        <Button onClick={() => closeMutation.mutate()} disabled={closeMutation.isPending || !closeForm.closingActual}>
          {closeMutation.isPending ? 'Closing…' : 'Close Shift'}
        </Button>
      </Modal>
    </div>
  );
}
