import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const LINKS = [
  ['/rooms/admin', 'rooms.manage', 'Manage rooms'],
  ['/room-types', 'rooms.manage', 'Room types and rates'],
  ['/reports', 'financial_reports.view', 'Reports'],
];

export function UserMenu({ role, can }: { role: string; can: (perm?: string) => boolean }) {
  const { user, properties, activeProperty, setActiveProperty, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  if (!user) return null;
  const links = LINKS.filter(([, perm]) => can(perm));
  const item = 'block w-full text-left rounded-lg px-3 py-2 text-sm hover:bg-brand-50';

  return (
    <div className="relative" ref={ref}>
      <button aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-2.5 rounded-full border border-slate-200 p-1 sm:pr-3 hover:bg-page">
        <span className="grid place-items-center w-8 h-8 rounded-full bg-night text-gold text-xs font-bold">{user.firstName[0]}{user.lastName[0]}</span>
        <span className="hidden sm:block text-sm font-semibold">{user.firstName}</span>
        <span aria-hidden="true" className="hidden sm:block text-slate-400 text-xs">▾</span>
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-64 z-50 bg-white rounded-xl border border-slate-200 shadow-xl p-2">
          <div className="px-3 py-2 border-b border-slate-100 mb-1">
            <div className="font-semibold">{user.firstName} {user.lastName}</div>
            <div className="text-xs text-slate-500 truncate">{user.email}</div>
            <span className="inline-block mt-1.5 rounded-full bg-brand-50 text-brand-dark text-xs font-medium px-2 py-0.5">{role}</span>
          </div>
          {properties.length > 1 && (
            <div className="border-b border-slate-100 pb-1 mb-1">
              <div className="px-3 py-1 text-xs text-slate-500">Switch property</div>
              {properties.map((p) => (
                <button key={p.id} className={item} onClick={() => { setActiveProperty(p); setOpen(false); }}>
                  {p.name} {p.id === activeProperty?.id && <span className="float-right text-brand">✓</span>}
                </button>
              ))}
            </div>
          )}
          {links.map(([to, , label]) => <Link key={to} to={to} className={item}>{label}</Link>)}
          <button onClick={() => logout()} className={`${item} text-red-700`}>Sign out</button>
        </div>
      )}
    </div>
  );
}
