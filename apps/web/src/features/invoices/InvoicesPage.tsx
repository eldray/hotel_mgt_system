import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface Invoice {
  id: string;
  invoiceNumber: string;
  status: string;
  total: string;
  amountPaid: string;
  issuedAt: string;
}

const STATUS_TONE: Record<string, 'positive' | 'info' | 'warning' | 'negative' | 'neutral'> = {
  DRAFT: 'neutral',
  ISSUED: 'warning',
  PARTIALLY_PAID: 'warning',
  PAID: 'positive',
  VOIDED: 'negative',
  REFUNDED: 'negative',
};

export function InvoicesPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [voidTarget, setVoidTarget] = useState<Invoice | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: invoices, isLoading } = useQuery({
    queryKey: ['invoices', activeProperty?.id],
    queryFn: async () => (await api.get<Invoice[]>(`/properties/${activeProperty!.id}/invoices`)).data,
    enabled: !!activeProperty,
  });

  const voidMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/invoices/${voidTarget!.id}/void`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices', activeProperty?.id] });
      setVoidTarget(null);
      setReason('');
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Invoices" description="Generated automatically at check-out." />

      <DataTable<Invoice>
        rows={invoices}
        isLoading={isLoading}
        keyFn={(i) => i.id}
        emptyMessage="No invoices yet."
        columns={[
          { header: 'Invoice #', render: (i) => <span className="font-mono text-xs">{i.invoiceNumber}</span> },
          { header: 'Issued', render: (i) => new Date(i.issuedAt).toLocaleDateString() },
          { header: 'Total', render: (i) => `GH₵${Number(i.total).toFixed(2)}` },
          { header: 'Paid', render: (i) => `GH₵${Number(i.amountPaid).toFixed(2)}` },
          { header: 'Status', render: (i) => <StatusPill label={i.status} tone={STATUS_TONE[i.status]} /> },
          {
            header: '',
            render: (i) =>
              i.status !== 'VOIDED' ? (
                <Button variant="danger" onClick={() => setVoidTarget(i)}>
                  Void
                </Button>
              ) : null,
          },
        ]}
      />

      <Modal open={!!voidTarget} onClose={() => { setVoidTarget(null); setReason(''); }} title={`Void ${voidTarget?.invoiceNumber ?? ''}`}>
        {error && <ErrorBanner message={error} />}
        <Field label="Reason for voiding">
          <TextInput value={reason} onChange={(e) => setReason(e.target.value)} required />
        </Field>
        <Button variant="danger" onClick={() => voidMutation.mutate()} disabled={voidMutation.isPending || reason.length < 3}>
          {voidMutation.isPending ? 'Voiding…' : 'Void Invoice'}
        </Button>
      </Modal>
    </div>
  );
}
