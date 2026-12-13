import { NavLink, Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { NotificationBell } from '../components/NotificationBell';

const NAV_GROUPS: { label: string; items: { to: string; label: string }[] }[] = [
  {
    label: 'Front Desk',
    items: [
      { to: '/dashboard', label: 'Dashboard' },
      { to: '/rooms', label: 'Room Map' },
      { to: '/reservations', label: 'Reservations' },
      { to: '/guests', label: 'Guests' },
    ],
  },
  {
    label: 'Property Setup',
    items: [
      { to: '/rooms/admin', label: 'Rooms' },
      { to: '/room-types', label: 'Room Types' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { to: '/invoices', label: 'Invoices' },
      { to: '/cashier-shifts', label: 'Cashier Shifts' },
      { to: '/expenses', label: 'Expenses' },
      { to: '/reports', label: 'Reports' },
      { to: '/night-audit', label: 'Night Audit' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/housekeeping', label: 'Housekeeping' },
      { to: '/maintenance', label: 'Maintenance' },
      { to: '/inventory', label: 'Inventory' },
      { to: '/suppliers', label: 'Suppliers' },
      { to: '/purchasing', label: 'Purchase Orders' },
    ],
  },
  {
    label: 'Hospitality',
    items: [
      { to: '/pos', label: 'Restaurant & Bar' },
      { to: '/laundry', label: 'Laundry' },
      { to: '/services', label: 'Other Services' },
    ],
  },
  {
    label: 'Sales & Guests',
    items: [
      { to: '/sales-partners', label: 'Sales & Partners' },
      { to: '/guest-relations', label: 'Guest Relations' },
    ],
  },
];

export function AppLayout() {
  const { user, properties, activeProperty, setActiveProperty, logout, loading } = useAuth();

  if (loading) return <div className="p-8 text-slate-500 text-sm">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-60 bg-white border-r border-slate-200 flex flex-col overflow-y-auto">
        <div className="px-4 py-4 border-b border-slate-200">
          <span className="font-semibold text-slate-900">StayMaster</span>
        </div>

        {properties.length > 0 && (
          <div className="px-4 py-3 border-b border-slate-200">
            <label className="block text-xs font-medium text-slate-500 mb-1">Property</label>
            <select
              className="w-full text-sm rounded-md border border-slate-300 px-2 py-1.5"
              value={activeProperty?.id}
              onChange={(e) => {
                const p = properties.find((p) => p.id === e.target.value);
                if (p) setActiveProperty(p);
              }}
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="flex-1 px-2 py-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-4">
              <div className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `block rounded-md px-3 py-1.5 text-sm font-medium ${
                        isActive ? 'bg-brand/10 text-brand' : 'text-slate-600 hover:bg-slate-100'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="px-4 py-3 border-t border-slate-200 text-sm">
          <div className="text-slate-700 font-medium">
            {user.firstName} {user.lastName}
          </div>
          <button onClick={() => logout()} className="text-slate-400 hover:text-slate-600 text-xs mt-1">
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-end px-6">
          <NotificationBell />
        </header>
        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
