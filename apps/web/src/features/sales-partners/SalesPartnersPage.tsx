import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, ErrorBanner } from '../../components/DataTable';
import { Button, Field, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';

type Tab = 'corporate' | 'agents' | 'groups' | 'events';

interface CorporateAccount { id: string; companyName: string; contactName: string | null; contractRate: string | null }
interface TravelAgent { id: string; name: string; contactName: string | null; commissionPercent: string }
interface GroupBooking { id: string; groupName: string; numberOfRooms: number; arrivalDate: string; departureDate: string }
interface EventRow { id: string; name: string; eventType: string; eventDate: string; capacity: number; price: string; status: string }

export function SalesPartnersPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('corporate');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [corpForm, setCorpForm] = useState({ companyName: '', contactName: '', email: '', phone: '', contractRate: '' });
  const [agentForm, setAgentForm] = useState({ name: '', contactName: '', email: '', phone: '', commissionPercent: '10' });
  const [groupForm, setGroupForm] = useState({ groupName: '', contactName: '', numberOfRooms: 1, arrivalDate: '', departureDate: '', groupRate: '' });
  const [eventForm, setEventForm] = useState({ eventType: '', name: '', capacity: 10, eventDate: '', price: '', contactName: '', contactPhone: '' });

  const corporateQuery = useQuery({
    queryKey: ['corporate-accounts', activeProperty?.id],
    queryFn: async () => (await api.get<CorporateAccount[]>(`/properties/${activeProperty!.id}/corporate-accounts`)).data,
    enabled: !!activeProperty && tab === 'corporate',
  });
  const agentsQuery = useQuery({
    queryKey: ['travel-agents', activeProperty?.id],
    queryFn: async () => (await api.get<TravelAgent[]>(`/properties/${activeProperty!.id}/travel-agents`)).data,
    enabled: !!activeProperty && tab === 'agents',
  });
  const groupsQuery = useQuery({
    queryKey: ['group-bookings', activeProperty?.id],
    queryFn: async () => (await api.get<GroupBooking[]>(`/properties/${activeProperty!.id}/group-bookings`)).data,
    enabled: !!activeProperty && tab === 'groups',
  });
  const eventsQuery = useQuery({
    queryKey: ['events', activeProperty?.id],
    queryFn: async () => (await api.get<EventRow[]>(`/properties/${activeProperty!.id}/events`)).data,
    enabled: !!activeProperty && tab === 'events',
  });

  function invalidate(key: string) {
    queryClient.invalidateQueries({ queryKey: [key, activeProperty?.id] });
  }

  const createCorpMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/corporate-accounts`, {
      ...corpForm, contractRate: corpForm.contractRate ? Number(corpForm.contractRate) : undefined,
    }),
    onSuccess: () => { invalidate('corporate-accounts'); setModalOpen(false); setError(null); setCorpForm({ companyName: '', contactName: '', email: '', phone: '', contractRate: '' }); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const createAgentMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/travel-agents`, { ...agentForm, commissionPercent: Number(agentForm.commissionPercent) }),
    onSuccess: () => { invalidate('travel-agents'); setModalOpen(false); setError(null); setAgentForm({ name: '', contactName: '', email: '', phone: '', commissionPercent: '10' }); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const createGroupMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/group-bookings`, {
      ...groupForm, numberOfRooms: Number(groupForm.numberOfRooms), groupRate: groupForm.groupRate ? Number(groupForm.groupRate) : undefined,
    }),
    onSuccess: () => { invalidate('group-bookings'); setModalOpen(false); setError(null); setGroupForm({ groupName: '', contactName: '', numberOfRooms: 1, arrivalDate: '', departureDate: '', groupRate: '' }); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const createEventMutation = useMutation({
    mutationFn: async () => api.post(`/properties/${activeProperty!.id}/events`, { ...eventForm, capacity: Number(eventForm.capacity), price: Number(eventForm.price) }),
    onSuccess: () => { invalidate('events'); setModalOpen(false); setError(null); setEventForm({ eventType: '', name: '', capacity: 10, eventDate: '', price: '', contactName: '', contactPhone: '' }); },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Sales & Partners" action={<Button onClick={() => setModalOpen(true)}>New {tab === 'corporate' ? 'Corporate Account' : tab === 'agents' ? 'Travel Agent' : tab === 'groups' ? 'Group Booking' : 'Event'}</Button>} />

      <div className="flex gap-1 border-b border-slate-200 mb-4">
        {([
          ['corporate', 'Corporate Accounts'],
          ['agents', 'Travel Agents'],
          ['groups', 'Group Bookings'],
          ['events', 'Events'],
        ] as [Tab, string][]).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px ${tab === key ? 'border-brand text-brand' : 'border-transparent text-slate-500'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'corporate' && (
        <DataTable<CorporateAccount>
          rows={corporateQuery.data} isLoading={corporateQuery.isLoading} keyFn={(c) => c.id} emptyMessage="No corporate accounts yet."
          columns={[
            { header: 'Company', render: (c) => c.companyName },
            { header: 'Contact', render: (c) => c.contactName ?? '—' },
            { header: 'Contract rate', render: (c) => c.contractRate ? `GH₵${Number(c.contractRate).toFixed(2)}` : '—' },
          ]}
        />
      )}

      {tab === 'agents' && (
        <DataTable<TravelAgent>
          rows={agentsQuery.data} isLoading={agentsQuery.isLoading} keyFn={(a) => a.id} emptyMessage="No travel agents yet."
          columns={[
            { header: 'Name', render: (a) => a.name },
            { header: 'Contact', render: (a) => a.contactName ?? '—' },
            { header: 'Commission', render: (a) => `${Number(a.commissionPercent)}%` },
          ]}
        />
      )}

      {tab === 'groups' && (
        <DataTable<GroupBooking>
          rows={groupsQuery.data} isLoading={groupsQuery.isLoading} keyFn={(g) => g.id} emptyMessage="No group bookings yet."
          columns={[
            { header: 'Group', render: (g) => g.groupName },
            { header: 'Rooms', render: (g) => g.numberOfRooms },
            { header: 'Arrival', render: (g) => new Date(g.arrivalDate).toLocaleDateString() },
            { header: 'Departure', render: (g) => new Date(g.departureDate).toLocaleDateString() },
          ]}
        />
      )}

      {tab === 'events' && (
        <DataTable<EventRow>
          rows={eventsQuery.data} isLoading={eventsQuery.isLoading} keyFn={(e) => e.id} emptyMessage="No events yet."
          columns={[
            { header: 'Event', render: (e) => e.name },
            { header: 'Type', render: (e) => e.eventType },
            { header: 'Date', render: (e) => new Date(e.eventDate).toLocaleDateString() },
            { header: 'Capacity', render: (e) => e.capacity },
            { header: 'Price', render: (e) => `GH₵${Number(e.price).toFixed(2)}` },
          ]}
        />
      )}

      <Modal open={modalOpen} onClose={() => { setModalOpen(false); setError(null); }} title="New">
        {error && <ErrorBanner message={error} />}

        {tab === 'corporate' && (
          <>
            <Field label="Company name"><TextInput value={corpForm.companyName} onChange={(e) => setCorpForm({ ...corpForm, companyName: e.target.value })} required /></Field>
            <Field label="Contact name"><TextInput value={corpForm.contactName} onChange={(e) => setCorpForm({ ...corpForm, contactName: e.target.value })} /></Field>
            <Field label="Email"><TextInput type="email" value={corpForm.email} onChange={(e) => setCorpForm({ ...corpForm, email: e.target.value })} /></Field>
            <Field label="Phone"><TextInput value={corpForm.phone} onChange={(e) => setCorpForm({ ...corpForm, phone: e.target.value })} /></Field>
            <Field label="Contract rate (per night, optional)"><TextInput type="number" min={0} step="0.01" value={corpForm.contractRate} onChange={(e) => setCorpForm({ ...corpForm, contractRate: e.target.value })} /></Field>
            <Button onClick={() => createCorpMutation.mutate()} disabled={createCorpMutation.isPending || !corpForm.companyName}>
              {createCorpMutation.isPending ? 'Creating…' : 'Create'}
            </Button>
          </>
        )}

        {tab === 'agents' && (
          <>
            <Field label="Agency name"><TextInput value={agentForm.name} onChange={(e) => setAgentForm({ ...agentForm, name: e.target.value })} required /></Field>
            <Field label="Contact name"><TextInput value={agentForm.contactName} onChange={(e) => setAgentForm({ ...agentForm, contactName: e.target.value })} /></Field>
            <Field label="Email"><TextInput type="email" value={agentForm.email} onChange={(e) => setAgentForm({ ...agentForm, email: e.target.value })} /></Field>
            <Field label="Phone"><TextInput value={agentForm.phone} onChange={(e) => setAgentForm({ ...agentForm, phone: e.target.value })} /></Field>
            <Field label="Commission %"><TextInput type="number" min={0} max={100} step="0.1" value={agentForm.commissionPercent} onChange={(e) => setAgentForm({ ...agentForm, commissionPercent: e.target.value })} /></Field>
            <Button onClick={() => createAgentMutation.mutate()} disabled={createAgentMutation.isPending || !agentForm.name}>
              {createAgentMutation.isPending ? 'Creating…' : 'Create'}
            </Button>
          </>
        )}

        {tab === 'groups' && (
          <>
            <Field label="Group name"><TextInput value={groupForm.groupName} onChange={(e) => setGroupForm({ ...groupForm, groupName: e.target.value })} required /></Field>
            <Field label="Contact name"><TextInput value={groupForm.contactName} onChange={(e) => setGroupForm({ ...groupForm, contactName: e.target.value })} /></Field>
            <Field label="Number of rooms"><TextInput type="number" min={1} value={groupForm.numberOfRooms} onChange={(e) => setGroupForm({ ...groupForm, numberOfRooms: Number(e.target.value) })} required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Arrival"><TextInput type="date" value={groupForm.arrivalDate} onChange={(e) => setGroupForm({ ...groupForm, arrivalDate: e.target.value })} required /></Field>
              <Field label="Departure"><TextInput type="date" value={groupForm.departureDate} onChange={(e) => setGroupForm({ ...groupForm, departureDate: e.target.value })} required /></Field>
            </div>
            <Field label="Group rate (per room/night, optional)"><TextInput type="number" min={0} step="0.01" value={groupForm.groupRate} onChange={(e) => setGroupForm({ ...groupForm, groupRate: e.target.value })} /></Field>
            <Button onClick={() => createGroupMutation.mutate()} disabled={createGroupMutation.isPending || !groupForm.groupName || !groupForm.arrivalDate || !groupForm.departureDate}>
              {createGroupMutation.isPending ? 'Creating…' : 'Create'}
            </Button>
          </>
        )}

        {tab === 'events' && (
          <>
            <Field label="Event name"><TextInput value={eventForm.name} onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })} required /></Field>
            <Field label="Event type"><TextInput value={eventForm.eventType} onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })} placeholder="e.g. Conference, Wedding" required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date"><TextInput type="date" value={eventForm.eventDate} onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })} required /></Field>
              <Field label="Capacity"><TextInput type="number" min={1} value={eventForm.capacity} onChange={(e) => setEventForm({ ...eventForm, capacity: Number(e.target.value) })} required /></Field>
            </div>
            <Field label="Price"><TextInput type="number" min={0} step="0.01" value={eventForm.price} onChange={(e) => setEventForm({ ...eventForm, price: e.target.value })} required /></Field>
            <Field label="Contact name"><TextInput value={eventForm.contactName} onChange={(e) => setEventForm({ ...eventForm, contactName: e.target.value })} /></Field>
            <Field label="Contact phone"><TextInput value={eventForm.contactPhone} onChange={(e) => setEventForm({ ...eventForm, contactPhone: e.target.value })} /></Field>
            <Button onClick={() => createEventMutation.mutate()} disabled={createEventMutation.isPending || !eventForm.name || !eventForm.eventType || !eventForm.eventDate || !eventForm.price}>
              {createEventMutation.isPending ? 'Creating…' : 'Create'}
            </Button>
          </>
        )}
      </Modal>
    </div>
  );
}
