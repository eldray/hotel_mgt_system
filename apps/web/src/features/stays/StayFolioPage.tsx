import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, ErrorBanner } from '../../components/DataTable';
import { Button, Field, TextInput, SelectInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface FolioItem {
  id: string;
  type: string;
  description: string;
  amount: string;
  createdAt: string;
}
interface Payment {
  id: string;
  amount: string;
  method: string;
  receiptNumber: string;
  createdAt: string;
}
interface Folio {
  id: string;
  status: string;
  balance: number;
  items: FolioItem[];
  payments: Payment[];
}

const ITEM_TYPES = ['SERVICE', 'ADJUSTMENT', 'DISCOUNT', 'TAX'];
const PAYMENT_METHODS = ['CASH', 'MOBILE_MONEY', 'CARD', 'BANK_TRANSFER'];

export function StayFolioPage() {
  const { stayId } = useParams<{ stayId: string }>();
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [chargeModalOpen, setChargeModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chargeForm, setChargeForm] = useState({ type: 'SERVICE', description: '', amount: '' });
  const [paymentForm, setPaymentForm] = useState({ amount: '', method: 'CASH', reference: '' });

  const { data: folio, isLoading } = useQuery({
    queryKey: ['folio', activeProperty?.id, stayId],
    queryFn: async () => (await api.get<Folio>(`/properties/${activeProperty!.id}/stays/${stayId}/folio`)).data,
    enabled: !!activeProperty && !!stayId,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['folio', activeProperty?.id, stayId] });

  const addChargeMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/stays/${stayId}/folio/items`, {
        ...chargeForm,
        amount: Number(chargeForm.amount),
      }),
    onSuccess: () => {
      invalidate();
      setChargeModalOpen(false);
      setChargeForm({ type: 'SERVICE', description: '', amount: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const addPaymentMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/stays/${stayId}/folio/payments`, {
        ...paymentForm,
        amount: Number(paymentForm.amount),
      }),
    onSuccess: () => {
      invalidate();
      setPaymentModalOpen(false);
      setPaymentForm({ amount: '', method: 'CASH', reference: '' });
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const checkOutMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/stays/${stayId}/check-out`),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['room-map', activeProperty?.id] });
      queryClient.invalidateQueries({ queryKey: ['reservations', activeProperty?.id] });
      const balance = res.data.outstandingBalance;
      alert(
        balance > 0
          ? `Checked out. Invoice ${res.data.invoice.invoiceNumber} — outstanding balance: GH₵${balance.toFixed(2)}`
          : `Checked out. Invoice ${res.data.invoice.invoiceNumber} — fully paid.`,
      );
      navigate('/reservations');
    },
    onError: (err) => alert(apiErrorMessage(err)),
  });

  if (!activeProperty || isLoading || !folio) {
    return <div className="text-sm text-slate-500">Loading folio…</div>;
  }

  return (
    <div>
      <PageHeader
        title="Guest Folio"
        description={`Status: ${folio.status}`}
        action={
          folio.status === 'OPEN' ? (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setChargeModalOpen(true)}>Add Charge</Button>
              <Button variant="secondary" onClick={() => setPaymentModalOpen(true)}>Record Payment</Button>
              <Button onClick={() => checkOutMutation.mutate()} disabled={checkOutMutation.isPending}>
                {checkOutMutation.isPending ? 'Checking out…' : 'Check Out'}
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-2">Charges</h3>
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {folio.items.length === 0 && <p className="text-sm text-slate-400 p-4">No charges yet.</p>}
            {folio.items.map((item) => (
              <div key={item.id} className="flex justify-between px-4 py-2.5 text-sm">
                <div>
                  <div className="text-slate-900">{item.description}</div>
                  <div className="text-xs text-slate-400">{item.type.replace(/_/g, ' ')}</div>
                </div>
                <div className="font-medium">GH₵{Number(item.amount).toFixed(2)}</div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-2">Payments</h3>
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {folio.payments.length === 0 && <p className="text-sm text-slate-400 p-4">No payments recorded yet.</p>}
            {folio.payments.map((p) => (
              <div key={p.id} className="flex justify-between px-4 py-2.5 text-sm">
                <div>
                  <div className="text-slate-900">{p.method.replace(/_/g, ' ')}</div>
                  <div className="text-xs text-slate-400 font-mono">{p.receiptNumber}</div>
                </div>
                <div className="font-medium text-emerald-600">GH₵{Number(p.amount).toFixed(2)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 bg-slate-50 border border-slate-200 rounded-lg px-5 py-4 flex justify-between items-center">
        <span className="text-sm font-medium text-slate-700">Balance</span>
        <span className={`text-lg font-semibold ${folio.balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
          GH₵{folio.balance.toFixed(2)}
        </span>
      </div>

      <Modal open={chargeModalOpen} onClose={() => setChargeModalOpen(false)} title="Add Charge">
        {error && <ErrorBanner message={error} />}
        <Field label="Type">
          <SelectInput value={chargeForm.type} onChange={(e) => setChargeForm({ ...chargeForm, type: e.target.value })}>
            {ITEM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </SelectInput>
        </Field>
        <Field label="Description">
          <TextInput value={chargeForm.description} onChange={(e) => setChargeForm({ ...chargeForm, description: e.target.value })} required />
        </Field>
        <Field label="Amount">
          <TextInput type="number" min={0} step="0.01" value={chargeForm.amount} onChange={(e) => setChargeForm({ ...chargeForm, amount: e.target.value })} required />
        </Field>
        <Button onClick={() => addChargeMutation.mutate()} disabled={addChargeMutation.isPending || !chargeForm.description || !chargeForm.amount}>
          {addChargeMutation.isPending ? 'Adding…' : 'Add Charge'}
        </Button>
      </Modal>

      <Modal open={paymentModalOpen} onClose={() => setPaymentModalOpen(false)} title="Record Payment">
        {error && <ErrorBanner message={error} />}
        <Field label="Amount">
          <TextInput type="number" min={0} step="0.01" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} required />
        </Field>
        <Field label="Method">
          <SelectInput value={paymentForm.method} onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}>
            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m.replace(/_/g, ' ')}</option>)}
          </SelectInput>
        </Field>
        <Field label="Reference (optional)">
          <TextInput value={paymentForm.reference} onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })} />
        </Field>
        <Button onClick={() => addPaymentMutation.mutate()} disabled={addPaymentMutation.isPending || !paymentForm.amount}>
          {addPaymentMutation.isPending ? 'Recording…' : 'Record Payment'}
        </Button>
      </Modal>
    </div>
  );
}
