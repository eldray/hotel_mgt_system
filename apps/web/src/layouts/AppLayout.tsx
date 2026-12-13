import { useState } from 'react';
import { NavLink, Outlet, Navigate, useLocation } from 'react-router-dom';
import { usePermissions } from '../hooks/usePermissions';
import { useAuth } from '../hooks/useAuth';
import { NotificationBell } from '../components/NotificationBell';

const NAV_GROUPS: { label: string; items: { to: string; perm?: string; label: string }[] }[] = [
  {
    label: 'Front Desk',
    items: [
      { to: '/dashboard', label: 'Dashboard' },
      { to: '/rooms', perm: 'rooms.view', label: 'Room Map' },
      { to: '/reservations', perm: 'reservations.view', label: 'Reservations' },
      { to: '/guests', perm: 'guests.view', label: 'Guests' },
    ],
  },
  {
    label: 'Property Setup',
    items: [
      { to: '/rooms/admin', perm: 'rooms.manage', label: 'Rooms' },
      { to: '/room-types', perm: 'rooms.manage', label: 'Room Types' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { to: '/invoices', perm: 'invoices.view', label: 'Invoices' },
      { to: '/cashier-shifts', perm: 'cashier_shift.view', label: 'Cashier Shifts' },
      { to: '/expenses', perm: 'expenses.view', label: 'Expenses' },
      { to: '/reports', perm: 'financial_reports.view', label: 'Reports' },
      { to: '/night-audit', perm: 'night_audit.view', label: 'Night Audit' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/housekeeping', perm: 'housekeeping.view', label: 'Housekeeping' },
      { to: '/maintenance', perm: 'maintenance.view', label: 'Maintenance' },
      { to: '/inventory', perm: 'inventory.view', label: 'Inventory' },
      { to: '/suppliers', perm: 'suppliers.view', label: 'Suppliers' },
      { to: '/purchasing', perm: 'purchases.view', label: 'Purchase Orders' },
    ],
  },
  {
    label: 'Hospitality',
    items: [
      { to: '/pos', perm: 'pos.view', label: 'Restaurant & Bar' },
      { to: '/laundry', perm: 'housekeeping.view', label: 'Laundry' },
      { to: '/services', perm: 'reservations.view', label: 'Other Services' },
    ],
  },
  {
    label: 'Sales & Guests',
    items: [
      { to: '/sales-partners', perm: 'corporate.view', label: 'Sales & Partners' },
      { to: '/guest-relations', perm: 'complaints.view', label: 'Guest Relations' },
    ],
  },
];

const ICONS: Record<string, string> = {
  '/dashboard': 'M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z',
  '/rooms': 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  '/reservations': 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  '/guests': 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  '/rooms/admin': 'M3 18V6M3 12h18v6M7 12V9h6v3',
  '/room-types': 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  '/invoices': 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  '/cashier-shifts': 'M3 7h18v12H3zM3 11h18M7 15h3',
  '/expenses': 'M12 3v18M17 7H9.5a2.5 2.5 0 000 5h5a2.5 2.5 0 010 5H6',
  '/reports': 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  '/night-audit': 'M20 14A8 8 0 1110 4a7 7 0 0010 10z',
  '/housekeeping': 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  '/maintenance': 'M14 6a4 4 0 005 5l-9 9a2 2 0 01-3-3l9-9a4 4 0 01-2-2z',
  '/inventory': 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  '/suppliers': 'M2 6h12v11H2zM14 10h4l4 4v3h-8M7 20a2 2 0 100-4M18 20a2 2 0 100-4',
  '/purchasing': 'M3 4h3l2 11h11l2-8H7M9 20h1M18 20h1',
  '/pos': 'M6 3v18M3 3v5a3 3 0 006 0V3M18 21V3c-3 2-4 6-4 10h4',
  '/laundry': 'M5 3h14v18H5zM12 17a4 4 0 100-8 4 4 0 000 8zM8 6h2',
  '/services': 'M4 18h16M5 18a7 7 0 0114 0M12 11V8M10 8h4',
  '/sales-partners': 'M3 8h18v12H3zM8 8V4h8v4M3 13h18',
  '/guest-relations': 'M4 4h16v12H9l-5 4z',
};

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function AppLayout() {
  const { user, properties, activeProperty, setActiveProperty, logout, loading } = useAuth();
  const { role, can, isLoading } = usePermissions();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState<string[]>(() => NAV_GROUPS.slice(1).map((g) => g.label));

  if (loading) return <div className="p-8 text-slate-500">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;

  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => can(i.perm)) })).filter((g) => g.items.length);
  const current = pathname.startsWith('/stays/')
    ? { perm: 'invoices.view' }
    : NAV_GROUPS.flatMap((g) => g.items).find((i) => i.to === pathname);

  return (
    <div className="h-full flex">
      {open && <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed md:static inset-y-0 left-0 z-40 w-64 shrink-0 bg-[#12342f] text-white flex-col ${open ? 'flex' : 'hidden md:flex'}`}>
        <div className="flex items-center gap-3 px-5 h-16 shrink-0 border-b border-white/10">
          <span className="grid place-items-center w-9 h-9 rounded-lg bg-[#d9a441] text-[#12342f] font-bold text-lg">S</span>
          <span className="text-lg font-bold">StayMaster</span>
        </div>
        {properties.length > 0 && (
          <div className="px-3 pt-4">
            <select
              aria-label="Property"
              className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-sm font-medium [&>option]:text-slate-900"
              value={activeProperty?.id}
              onChange={(e) => {
                const p = properties.find((p) => p.id === e.target.value);
                if (p) setActiveProperty(p);
              }}
            >
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        )}
        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {groups.map((group) => {
            const active = group.items.some((i) => i.to === pathname);
            const shown = active || !closed.includes(group.label);
            return (
              <div key={group.label} className="mb-2">
                <button
                  aria-expanded={shown}
                  onClick={() => setClosed((c) => (c.includes(group.label) ? c.filter((l) => l !== group.label) : [...c, group.label]))}
                  className="w-full flex justify-between px-3 py-2 text-xs font-semibold text-white/50 hover:text-white"
                >
                  {group.label}
                  <span aria-hidden="true">{shown ? '−' : '+'}</span>
                </button>
                {shown && group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 mb-0.5 text-sm ${isActive ? 'bg-white/15 font-semibold text-white shadow-[inset_3px_0_0_#d9a441]' : 'text-white/75 hover:bg-white/10 hover:text-white'}`
                    }
                  >
                    <Icon d={ICONS[item.to]} />
                    {item.label}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="flex items-center gap-3 p-4 border-t border-white/10">
          <span className="grid place-items-center w-9 h-9 rounded-full bg-white/15 text-sm font-semibold">{user.firstName[0]}{user.lastName[0]}</span>
          <div className="flex-1 min-w-0 leading-tight">
            <div className="text-sm font-semibold truncate">{user.firstName} {user.lastName}</div>
            <div className="text-xs text-white/60 truncate">{role}</div>
          </div>
          <button onClick={() => logout()} title="Sign out" aria-label="Sign out" className="p-2 rounded-lg text-white/70 hover:bg-white/10 hover:text-white">
            <Icon d="M9 4H4v16h5M16 8l4 4-4 4M20 12H9" />
          </button>
        </div>
      </aside>
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 shrink-0 bg-white border-b border-slate-200 flex items-center gap-3 px-4 md:px-8">
          <button aria-label="Open menu" className="md:hidden p-2 -ml-2" onClick={() => setOpen(true)}>
            <Icon d="M4 6h16M4 12h16M4 18h16" />
          </button>
          <div className="leading-tight">
            <div className="font-semibold">{current && 'label' in current ? current.label : 'Guest folio'}</div>
            <div className="text-xs text-slate-500">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          </div>
          <div className="ml-auto"><NotificationBell /></div>
        </header>
        <main className="flex-1 p-4 md:p-8 overflow-y-auto">
          {isLoading ? <p className="text-slate-500">Loading…</p>
            : can(current?.perm) ? <Outlet />
            : <p className="text-slate-600">Your role{role ? ` (${role})` : ''} doesn’t include this page. Ask a manager for access.</p>}
        </main>
      </div>
    </div>
  );
}