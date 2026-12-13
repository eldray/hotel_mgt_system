import { useAuth } from '../../hooks/useAuth';

const CARDS = [
  'Total rooms',
  'Occupied rooms',
  "Today's arrivals",
  "Today's departures",
  'Occupancy %',
  'Room revenue',
];

export function DashboardPage() {
  const { activeProperty } = useAuth();

  return (
    <div>
      <h1 className="text-lg font-semibold text-slate-900 mb-1">
        {activeProperty ? activeProperty.name : 'Dashboard'}
      </h1>
      <p className="text-sm text-slate-500 mb-6">
        Live occupancy, revenue, and front-desk metrics will populate these cards once
        Rooms and Reservations (Phase 2) are in place.
      </p>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {CARDS.map((label) => (
          <div key={label} className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-500 mb-2">{label}</div>
            <div className="text-2xl font-semibold text-slate-300">—</div>
          </div>
        ))}
      </div>
    </div>
  );
}
