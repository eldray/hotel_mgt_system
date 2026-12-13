import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable, StatusPill, ErrorBanner } from '../../components/DataTable';
import { Button, Field, TextInput, SelectInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { apiErrorMessage } from '../../utils/errors';
import type { Guest } from '../guests/GuestsPage';

interface Reservation {
  id: string;
  confirmationNumber: string;
  checkInDate: string;
  checkOutDate: string;
  status: string;
  rate: string;
  guest: { firstName: string; lastName: string };
  roomType: { name: string };
  room: { roomNumber: string } | null;
}
interface RoomType {
  id: string;
  name: string;
  baseRate: string;
}

const STATUS_TONE: Record<string, 'positive' | 'info' | 'warning' | 'negative' | 'neutral'> = {
  INQUIRY: 'neutral',
  PENDING: 'warning',
  CONFIRMED: 'info',
  CHECKED_IN: 'positive',
  CHECKED_OUT: 'neutral',
  CANCELLED: 'negative',
  NO_SHOW: 'negative',
  COMPLETED: 'neutral',
};

export function ReservationsPage() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guestSearch, setGuestSearch] = useState('');
  const [selectedGuest, setSelectedGuest] = useState<Guest | null>(null);
  const [availability, setAvailability] = useState<'unknown' | 'checking' | 'available' | 'unavailable'>('unknown');
  const [form, setForm] = useState({
    roomTypeId: '', checkInDate: '', checkOutDate: '', adults: 1, children: 0, rate: '',
  });

  const { data: reservations, isLoading } = useQuery({
    queryKey: ['reservations', activeProperty?.id, statusFilter],
    queryFn: async () =>
      (await api.get<Reservation[]>(`/properties/${activeProperty!.id}/reservations`, {
        params: statusFilter ? { status: statusFilter } : {},
      })).data,
    enabled: !!activeProperty,
  });

  const { data: roomTypes } = useQuery({
    queryKey: ['room-types', activeProperty?.id],
    queryFn: async () => (await api.get<RoomType[]>(`/properties/${activeProperty!.id}/room-types`)).data,
    enabled: !!activeProperty,
  });

  const { data: guestResults } = useQuery({
    queryKey: ['guest-search', activeProperty?.id, guestSearch],
    queryFn: async () =>
      (await api.get<Guest[]>(`/properties/${activeProperty!.id}/guests`, { params: { q: guestSearch } })).data,
    enabled: !!activeProperty && guestSearch.length > 1 && !selectedGuest,
  });

  async function checkAvailability(roomTypeId: string, checkIn: string, checkOut: string) {
    if (!roomTypeId || !checkIn || !checkOut) {
      setAvailability('unknown');
      return;
    }
    setAvailability('checking');
    try {
      const res = await api.get(`/properties/${activeProperty!.id}/reservations/availability`, {
        params: { roomTypeId, checkIn, checkOut },
      });
      setAvailability(res.data.available ? 'available' : 'unavailable');
    } catch {
      setAvailability('unknown');
    }
  }

  const createMutation = useMutation({
    mutationFn: async () =>
      api.post(`/properties/${activeProperty!.id}/reservations`, {
        ...form,
        guestId: selectedGuest!.id,
        adults: Number(form.adults),
        children: Number(form.children),
        rate: Number(form.rate),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reservations', activeProperty?.id] });
      resetForm();
      setModalOpen(false);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const checkInMutation = useMutation({
    mutationFn: async (reservationId: string) =>
      api.post(`/properties/${activeProperty!.id}/reservations/${reservationId}/check-in`, {}),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['reservations', activeProperty?.id] });
      queryClient.invalidateQueries({ queryKey: ['room-map', activeProperty?.id] });
      navigate(`/stays/${res.data.id}`);
    },
    onError: (err) => alert(apiErrorMessage(err)),
  });

  function resetForm() {
    setSelectedGuest(null);
    setGuestSearch('');
    setAvailability('unknown');
    setError(null);
    setForm({ roomTypeId: '', checkInDate: '', checkOutDate: '', adults: 1, children: 0, rate: '' });
  }

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader
        title="Reservations"
        action={<Button onClick={() => setModalOpen(true)}>New Reservation</Button>}
      />

      <div className="mb-4">
        <SelectInput value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="max-w-xs">
          <option value="">All statuses</option>
          {Object.keys(STATUS_TONE).map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </SelectInput>
      </div>

      <DataTable<Reservation>
        rows={reservations}
        isLoading={isLoading}
        keyFn={(r) => r.id}
        emptyMessage="No reservations yet."
        columns={[
          { header: 'Confirmation', render: (r) => <span className="font-mono text-xs">{r.confirmationNumber}</span> },
          { header: 'Guest', render: (r) => `${r.guest.firstName} ${r.guest.lastName}` },
          { header: 'Room Type', render: (r) => r.roomType.name },
          { header: 'Room', render: (r) => r.room?.roomNumber ?? '—' },
          { header: 'Check-in', render: (r) => new Date(r.checkInDate).toLocaleDateString() },
          { header: 'Check-out', render: (r) => new Date(r.checkOutDate).toLocaleDateString() },
          { header: 'Status', render: (r) => <StatusPill label={r.status} tone={STATUS_TONE[r.status]} /> },
          {
            header: '',
            render: (r) =>
              ['PENDING', 'CONFIRMED'].includes(r.status) ? (
                <Button
                  variant="secondary"
                  onClick={(e) => {
                    e.stopPropagation();
                    checkInMutation.mutate(r.id);
                  }}
                  disabled={checkInMutation.isPending}
                >
                  Check In
                </Button>
              ) : r.status === 'CHECKED_IN' ? (
                <span className="text-xs text-slate-400">In house</span>
              ) : null,
          },
        ]}
      />

      <Modal open={modalOpen} onClose={() => { setModalOpen(false); resetForm(); }} title="New Reservation">
        {error && <ErrorBanner message={error} />}

        <Field label="Guest">
          {selectedGuest ? (
            <div className="flex items-center justify-between rounded-md border border-slate-300 px-3 py-2 text-sm">
              <span>{selectedGuest.firstName} {selectedGuest.lastName}{selectedGuest.phone ? ` — ${selectedGuest.phone}` : ''}</span>
              <button className="text-slate-400 hover:text-slate-600 text-xs" onClick={() => setSelectedGuest(null)}>
                Change
              </button>
            </div>
          ) : (
            <>
              <TextInput
                placeholder="Search guest by name or phone…"
                value={guestSearch}
                onChange={(e) => setGuestSearch(e.target.value)}
              />
              {guestResults && guestResults.length > 0 && (
                <div className="mt-1 border border-slate-200 rounded-md max-h-40 overflow-y-auto">
                  {guestResults.map((g) => (
                    <button
                      key={g.id}
                      className="block w-full text-left px-3 py-2 text-sm hover:bg-slate-50"
                      onClick={() => { setSelectedGuest(g); setGuestSearch(''); }}
                    >
                      {g.firstName} {g.lastName} {g.phone ? `— ${g.phone}` : ''}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </Field>

        <Field label="Room type">
          <SelectInput
            value={form.roomTypeId}
            onChange={(e) => {
              const rt = roomTypes?.find((r) => r.id === e.target.value);
              const next = { ...form, roomTypeId: e.target.value, rate: rt?.baseRate ?? form.rate };
              setForm(next);
              checkAvailability(next.roomTypeId, next.checkInDate, next.checkOutDate);
            }}
            required
          >
            <option value="">Select…</option>
            {roomTypes?.map((rt) => (
              <option key={rt.id} value={rt.id}>{rt.name}</option>
            ))}
          </SelectInput>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Check-in">
            <TextInput
              type="date"
              value={form.checkInDate}
              onChange={(e) => {
                const next = { ...form, checkInDate: e.target.value };
                setForm(next);
                checkAvailability(next.roomTypeId, next.checkInDate, next.checkOutDate);
              }}
              required
            />
          </Field>
          <Field label="Check-out">
            <TextInput
              type="date"
              value={form.checkOutDate}
              onChange={(e) => {
                const next = { ...form, checkOutDate: e.target.value };
                setForm(next);
                checkAvailability(next.roomTypeId, next.checkInDate, next.checkOutDate);
              }}
              required
            />
          </Field>
        </div>

        {availability === 'checking' && <p className="text-xs text-slate-400 mb-3">Checking availability…</p>}
        {availability === 'available' && <p className="text-xs text-emerald-600 mb-3">✓ Available for these dates</p>}
        {availability === 'unavailable' && <p className="text-xs text-red-600 mb-3">No rooms of this type available for these dates.</p>}

        <div className="grid grid-cols-3 gap-3">
          <Field label="Adults">
            <TextInput type="number" min={1} value={form.adults} onChange={(e) => setForm({ ...form, adults: Number(e.target.value) })} />
          </Field>
          <Field label="Children">
            <TextInput type="number" min={0} value={form.children} onChange={(e) => setForm({ ...form, children: Number(e.target.value) })} />
          </Field>
          <Field label="Rate/night">
            <TextInput type="number" min={0} step="0.01" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} required />
          </Field>
        </div>

        <Button
          onClick={() => createMutation.mutate()}
          disabled={
            createMutation.isPending ||
            !selectedGuest || !form.roomTypeId || !form.checkInDate || !form.checkOutDate || !form.rate ||
            availability === 'unavailable'
          }
        >
          {createMutation.isPending ? 'Creating…' : 'Create Reservation'}
        </Button>
      </Modal>
    </div>
  );
}
