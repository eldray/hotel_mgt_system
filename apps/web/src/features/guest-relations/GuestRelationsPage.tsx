import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, SelectInput, TextArea } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

interface Feedback { id: string; rating: number; category: string; comments: string | null; createdAt: string }
interface Complaint { id: string; category: string; description: string; priority: string; status: string; resolution: string | null }

const COMPLAINT_NEXT: Record<string, string[]> = {
  OPEN: ['ASSIGNED', 'CLOSED'],
  ASSIGNED: ['INVESTIGATING', 'OPEN'],
  INVESTIGATING: ['RESOLVED'],
  RESOLVED: ['CLOSED', 'INVESTIGATING'],
};

export function GuestRelationsPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'complaints' | 'feedback'>('complaints');
  const [complaintModalOpen, setComplaintModalOpen] = useState(false);
  const [resolveTarget, setResolveTarget] = useState<Complaint | null>(null);
  const [resolveNote, setResolveNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [complaintForm, setComplaintForm] = useState({ category: '', description: '', priority: 'NORMAL' });

  const complaintsQuery = useQuery({
    queryKey: ['complaints', activeProperty?.id],
    queryFn: async () => (await api.get<Complaint[]>(`/properties/${activeProperty!.id}/complaints`)).data,
    enabled: !!activeProperty && tab === 'complaints',
  });

  const feedbackQuery = useQuery({
    queryKey: ['feedback', activeProperty?.id],
    queryFn: async () => (await api.get<Feedback[]>(`/properties/${activeProperty!.id}/feedback`)).data,
    enabled: !!activeProperty && tab === 'feedback',
  });

  const invalidateComplaints = () => queryClient.invalidateQueries({ queryKey: ['complaints', activeProperty?.id] });

  const createComplaintMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/complaints`, complaintForm),
    onSuccess: () => { invalidateComplaints(); setComplaintModalOpen(false); setComplaintForm({ category: '', description: '', priority: 'NORMAL' }); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status, resolution }: { id: string; status: string; resolution?: string }) =>
      api.post(`/properties/${activeProperty!.id}/complaints/${id}/status`, { status, resolution }),
    onSuccess: () => { invalidateComplaints(); setResolveTarget(null); setResolveNote(''); setError(null); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  function handleStatusClick(complaint: Complaint, status: string) {
    if (status === 'RESOLVED' && !complaint.resolution) {
      setResolveTarget(complaint);
    } else {
      statusMutation.mutate({ id: complaint.id, status });
    }
  }

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Guest Relations" action={tab === 'complaints' ? <Button onClick={() => setComplaintModalOpen(true)}>New Complaint</Button> : undefined} />

      <div className="flex gap-1 border-b border-slate-200 mb-4">
        {(['complaints', 'feedback'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px capitalize ${tab === t ? 'border-brand text-brand' : 'border-transparent text-slate-500'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'complaints' && (
        <DataTable<Complaint>
          rows={complaintsQuery.data} isLoading={complaintsQuery.isLoading} keyFn={(c) => c.id} emptyMessage="No complaints logged."
          columns={[
            { header: 'Category', render: (c) => c.category },
            { header: 'Description', render: (c) => <span className="max-w-xs truncate block">{c.description}</span> },
            { header: 'Priority', render: (c) => <StatusPill label={c.priority} tone={c.priority === 'HIGH' ? 'negative' : 'neutral'} /> },
            { header: 'Status', render: (c) => <StatusPill label={c.status} tone={c.status === 'CLOSED' ? 'positive' : 'warning'} /> },
            {
              header: '',
              render: (c) => (
                <div className="flex gap-1.5">
                  {(COMPLAINT_NEXT[c.status] ?? []).map((s) => (
                    <Button key={s} variant="secondary" onClick={() => handleStatusClick(c, s)}>{s.replace(/_/g, ' ')}</Button>
                  ))}
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === 'feedback' && (
        <DataTable<Feedback>
          rows={feedbackQuery.data} isLoading={feedbackQuery.isLoading} keyFn={(f) => f.id} emptyMessage="No feedback submitted yet."
          columns={[
            { header: 'Rating', render: (f) => '★'.repeat(f.rating) + '☆'.repeat(5 - f.rating) },
            { header: 'Category', render: (f) => f.category },
            { header: 'Comments', render: (f) => f.comments ?? '—' },
            { header: 'Date', render: (f) => new Date(f.createdAt).toLocaleDateString() },
          ]}
        />
      )}

      <Modal open={complaintModalOpen} onClose={() => setComplaintModalOpen(false)} title="New Complaint">
        {error && <ErrorBanner message={error} />}
        <Field label="Category">
          <TextArea value={complaintForm.category} onChange={(e) => setComplaintForm({ ...complaintForm, category: e.target.value })} placeholder="e.g. Noise, Cleanliness, Billing" required />
        </Field>
        <Field label="Description">
          <TextArea value={complaintForm.description} onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })} required />
        </Field>
        <Field label="Priority">
          <SelectInput value={complaintForm.priority} onChange={(e) => setComplaintForm({ ...complaintForm, priority: e.target.value })}>
            <option value="LOW">Low</option>
            <option value="NORMAL">Normal</option>
            <option value="HIGH">High</option>
          </SelectInput>
        </Field>
        <Button onClick={() => createComplaintMutation.mutate()} disabled={createComplaintMutation.isPending || !complaintForm.category || !complaintForm.description}>
          {createComplaintMutation.isPending ? 'Logging…' : 'Log Complaint'}
        </Button>
      </Modal>

      <Modal open={!!resolveTarget} onClose={() => setResolveTarget(null)} title="Resolve Complaint">
        {error && <ErrorBanner message={error} />}
        <Field label="Resolution note (required)">
          <TextArea value={resolveNote} onChange={(e) => setResolveNote(e.target.value)} required />
        </Field>
        <Button
          onClick={() => resolveTarget && statusMutation.mutate({ id: resolveTarget.id, status: 'RESOLVED', resolution: resolveNote })}
          disabled={statusMutation.isPending || resolveNote.length < 1}
        >
          {statusMutation.isPending ? 'Saving…' : 'Mark Resolved'}
        </Button>
      </Modal>
    </div>
  );
}
