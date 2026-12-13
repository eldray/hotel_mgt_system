import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';

interface Room { id: string; roomNumber: string; status: string; guestName: string | null; checkOutDate: string | null }

export function DashboardPage() {
  const { activeProperty } = useAuth();
  const { can } = usePermissions();
  const { data: rooms = [], isError } = useQuery({
    queryKey: ['room-map', activeProperty?.id],
    queryFn: async () => (await api.get<Room[]>(`/properties/${activeProperty!.id}/rooms/map`)).data,
    enabled: !!activeProperty && can('rooms.view'),
  });

  const count = (...s: string[]) => rooms.filter((r) => s.includes(r.status)).length;
  const today = new Date().toISOString().slice(0, 10);
  const due = rooms.filter((r) => r.status === 'OCCUPIED' && r.checkOutDate && r.checkOutDate.slice(0, 10) <= today);
  const stats = [
    ['Occupancy', rooms.length ? `${Math.round((count('OCCUPIED') / rooms.length) * 100)}%` : '0%'],
    ['Occupied', count('OCCUPIED')],
    ['Ready to sell', count('AVAILABLE')],
    ['Need cleaning', count('DIRTY', 'CLEANING')],
  ];
  const actions = [
    ['/reservations', 'reservations.create', 'New reservation'],
    ['/rooms', 'rooms.view', 'Open room map'],
    ['/housekeeping', 'housekeeping.view', 'Housekeeping tasks'],
    ['/pos', 'pos.create', 'Take an order'],
    ['/rooms/admin', 'rooms.manage', 'Set up rooms'],
  ].filter(([, perm]) => can(perm));

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-bold mb-4">{activeProperty?.name ?? 'Dashboard'}</h1>
      <div className="flex flex-wrap gap-2 mb-6">
        {actions.map(([to, , label]) => (
          <Link key={to} to={to} className="rounded-lg bg-brand hover:bg-brand-dark text-white px-4 py-2 text-sm font-medium">{label}</Link>
        ))}
      </div>
      {isError && <p className="text-red-700 mb-4">Room figures couldn’t load. Refresh to try again.</p>}
      {can('rooms.view') && !isError && (
        <>
          <dl className="grid grid-cols-2 md:grid-cols-4 bg-white rounded-xl border border-slate-200 mb-6">
            {stats.map(([label, value]) => (
              <div key={label} className="p-5">
                <dt className="text-sm text-slate-500">{label}</dt>
                <dd className="text-3xl font-bold mt-1">{value}</dd>
              </div>
            ))}
          </dl>
          <h2 className="font-semibold mb-2">Due to check out</h2>
          <ul className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {due.map((r) => (
              <li key={r.id} className="px-4 py-3 flex justify-between"><span>Room {r.roomNumber}</span><span>{r.guestName}</span></li>
            ))}
            {!due.length && <li className="px-4 py-3 text-slate-500">No check-outs due.</li>}
          </ul>
        </>
      )}
    </div>
  );
}
