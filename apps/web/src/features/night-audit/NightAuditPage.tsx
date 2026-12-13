import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, TextInput, TextArea } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface Audit {
  id: string;
  businessDate: string;
  status: string;
  roomRevenue: string;
  totalRevenue: string;
  roomsOccupied: number;
  occupancyPercent: string;
}
interface Preview {
  roomRevenue: number;
  otherRevenue: number;
  totalRevenue: number;
  roomsOccupied: number;
  roomsAvailable: number;
  occupancyPercent: number;
  exceptions: {
    noShows: { confirmationNumber: string; guest: { firstName: string; lastName: string } }[];
    lateCheckouts: { confirmationNumber: string; guest: { firstName: string; lastName: string } }[];
    openShifts: { id: string }[];
  };
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function NightAuditPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [businessDate, setBusinessDate] = useState(todayStr());
  const [reopenTarget, setReopenTarget] = useState<Audit | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: history, isLoading } = useQuery({
    queryKey: ['night-audit-history', activeProperty?.id],
    queryFn: async () => (await api.get<Audit[]>(`/properties/${activeProperty!.id}/night-audit`)).data,
    enabled: !!activeProperty,
  });

  const { data: preview, isLoading: previewLoading, refetch: refetchPreview } = useQuery({
    queryKey: ['night-audit-preview', activeProperty?.id, businessDate],
    queryFn: async () => (await api.get<Preview>(`/properties/${activeProperty!.id}/night-audit/preview`, { params: { businessDate } })).data,
    enabled: !!activeProperty && !!businessDate,
  });

  const runMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/night-audit/run`, { businessDate }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['night-audit-history', activeProperty?.id] });
      refetchPreview();
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const reopenMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/night-audit/reopen`, { businessDate: reopenTarget!.businessDate, reason: reopenReason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['night-audit-history', activeProperty?.id] });
      setReopenTarget(null);
      setReopenReason('');
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  const alreadyCompletedToday = history?.some((a) => a.businessDate.slice(0, 10) === businessDate && a.status === 'COMPLETED');

  return (
    <div>
      <PageHeader title="Night Audit" description="Available on Professional plans and above." />

      <div className="bg-white border border-slate-200 rounded-lg p-5 mb-6">
        <div className="flex items-end gap-3 mb-4">
          <Field label="Business date">
            <TextInput type="date" value={businessDate} onChange={(e) => setBusinessDate(e.target.value)} />
          </Field>
          <Button onClick={() => runMutation.mutate()} disabled={runMutation.isPending || alreadyCompletedToday}>
            {runMutation.isPending ? 'Running…' : alreadyCompletedToday ? 'Already Completed' : 'Run Audit'}
          </Button>
        </div>

        {error && <ErrorBanner message={error} />}

        {previewLoading ? (
          <p className="text-sm text-slate-400">Loading preview…</p>
        ) : preview ? (
          <>
            <div className="grid grid-cols-4 gap-4 mb-4">
              <div className="bg-slate-50 rounded-md p-3">
                <div className="text-xs text-slate-500">Room Revenue</div>
                <div className="text-lg font-semibold">GH₵{preview.roomRevenue.toFixed(2)}</div>
              </div>
              <div className="bg-slate-50 rounded-md p-3">
                <div className="text-xs text-slate-500">Other Revenue</div>
                <div className="text-lg font-semibold">GH₵{preview.otherRevenue.toFixed(2)}</div>
              </div>
              <div className="bg-slate-50 rounded-md p-3">
                <div className="text-xs text-slate-500">Occupancy</div>
                <div className="text-lg font-semibold">{preview.occupancyPercent}%</div>
              </div>
              <div className="bg-slate-50 rounded-md p-3">
                <div className="text-xs text-slate-500">Rooms Occupied</div>
                <div className="text-lg font-semibold">{preview.roomsOccupied}/{preview.roomsOccupied + preview.roomsAvailable}</div>
              </div>
            </div>

            {(preview.exceptions.noShows.length > 0 || preview.exceptions.lateCheckouts.length > 0 || preview.exceptions.openShifts.length > 0) && (
              <div className="bg-amber-50 border border-amber-200 rounded-md p-3 text-sm">
                <div className="font-medium text-amber-800 mb-1">Exceptions</div>
                {preview.exceptions.noShows.length > 0 && (
                  <p className="text-amber-700">No-shows: {preview.exceptions.noShows.map((r) => r.confirmationNumber).join(', ')}</p>
                )}
                {preview.exceptions.lateCheckouts.length > 0 && (
                  <p className="text-amber-700">Late checkouts: {preview.exceptions.lateCheckouts.map((r) => r.confirmationNumber).join(', ')}</p>
                )}
                {preview.exceptions.openShifts.length > 0 && (
                  <p className="text-amber-700">{preview.exceptions.openShifts.length} cashier shift(s) still open</p>
                )}
              </div>
            )}
          </>
        ) : null}
      </div>

      <h3 className="text-sm font-semibold text-slate-700 mb-2">History</h3>
      <DataTable<Audit>
        rows={history}
        isLoading={isLoading}
        keyFn={(a) => a.id}
        emptyMessage="No audits run yet."
        columns={[
          { header: 'Date', render: (a) => a.businessDate.slice(0, 10) },
          { header: 'Revenue', render: (a) => `GH₵${Number(a.totalRevenue).toFixed(2)}` },
          { header: 'Occupancy', render: (a) => `${Number(a.occupancyPercent)}%` },
          { header: 'Status', render: (a) => <StatusPill label={a.status} tone={a.status === 'COMPLETED' ? 'positive' : 'warning'} /> },
          {
            header: '',
            render: (a) => a.status === 'COMPLETED' ? <Button variant="secondary" onClick={() => setReopenTarget(a)}>Reopen</Button> : null,
          },
        ]}
      />

      <Modal open={!!reopenTarget} onClose={() => setReopenTarget(null)} title={`Reopen Audit — ${reopenTarget?.businessDate.slice(0, 10) ?? ''}`}>
        {error && <ErrorBanner message={error} />}
        <Field label="Reason (required)">
          <TextArea value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} required />
        </Field>
        <Button onClick={() => reopenMutation.mutate()} disabled={reopenMutation.isPending || reopenReason.length < 3}>
          {reopenMutation.isPending ? 'Reopening…' : 'Reopen'}
        </Button>
      </Modal>
    </div>
  );
}
