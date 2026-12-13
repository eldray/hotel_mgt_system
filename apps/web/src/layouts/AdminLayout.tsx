import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function AdminLayout() {
  const { user, logout, loading } = useAuth();

  if (loading) return <div className="p-8 text-slate-500 text-sm">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.isSuperAdmin) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-56 bg-slate-900 text-slate-300 flex flex-col">
        <div className="px-4 py-4 border-b border-slate-700">
          <span className="font-semibold text-white">Keystead PMS</span>
          <div className="text-xs text-slate-400">Platform Admin</div>
        </div>
        <nav className="flex-1 px-2 py-3">
          <NavLink
            to="/admin/tenants"
            className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-800 text-white' : 'hover:bg-slate-800'}`}
          >
            Tenants
          </NavLink>
        </nav>
        <div className="px-4 py-3 border-t border-slate-700 text-sm">
          <div className="text-slate-200">{user.firstName} {user.lastName}</div>
          <button onClick={() => logout()} className="text-slate-400 hover:text-slate-200 text-xs mt-1">Sign out</button>
        </div>
      </aside>
      <main className="flex-1 p-6">
        <Outlet />
      </main>
    </div>
  );
}
