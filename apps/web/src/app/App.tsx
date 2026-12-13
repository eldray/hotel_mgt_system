import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../hooks/useAuth';
import { AppLayout } from '../layouts/AppLayout';
import { LoginPage } from '../features/auth/LoginPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { RoomMapPage } from '../features/rooms/RoomMapPage';
import { RoomsAdminPage } from '../features/rooms/RoomsAdminPage';
import { RoomTypesPage } from '../features/room-types/RoomTypesPage';
import { GuestsPage } from '../features/guests/GuestsPage';
import { ReservationsPage } from '../features/reservations/ReservationsPage';
import { StayFolioPage } from '../features/stays/StayFolioPage';
import { InvoicesPage } from '../features/invoices/InvoicesPage';
import { CashierShiftsPage } from '../features/cashier-shifts/CashierShiftsPage';
import { ExpensesPage } from '../features/expenses/ExpensesPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { HousekeepingPage } from '../features/housekeeping/HousekeepingPage';
import { MaintenancePage } from '../features/maintenance/MaintenancePage';
import { SuppliersPage } from '../features/suppliers/SuppliersPage';
import { InventoryPage } from '../features/inventory/InventoryPage';
import { PurchasingPage } from '../features/purchasing/PurchasingPage';
import { PosPage } from '../features/pos/PosPage';
import { LaundryPage } from '../features/laundry/LaundryPage';
import { ServicesPage } from '../features/services/ServicesPage';
import { SalesPartnersPage } from '../features/sales-partners/SalesPartnersPage';
import { GuestRelationsPage } from '../features/guest-relations/GuestRelationsPage';
import { NightAuditPage } from '../features/night-audit/NightAuditPage';
import { SelfSignupPage } from '../features/self-signup/SelfSignupPage';
import { AdminLayout } from '../layouts/AdminLayout';
import { TenantsListPage } from '../features/admin/TenantsListPage';
import { TenantDetailPage } from '../features/admin/TenantDetailPage';

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SelfSignupPage />} />
            <Route element={<AdminLayout />}>
              <Route path="/admin/tenants" element={<TenantsListPage />} />
              <Route path="/admin/tenants/:tenantId" element={<TenantDetailPage />} />
            </Route>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/rooms" element={<RoomMapPage />} />
              <Route path="/rooms/admin" element={<RoomsAdminPage />} />
              <Route path="/room-types" element={<RoomTypesPage />} />
              <Route path="/guests" element={<GuestsPage />} />
              <Route path="/reservations" element={<ReservationsPage />} />
              <Route path="/stays/:stayId" element={<StayFolioPage />} />
              <Route path="/invoices" element={<InvoicesPage />} />
              <Route path="/cashier-shifts" element={<CashierShiftsPage />} />
              <Route path="/expenses" element={<ExpensesPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/housekeeping" element={<HousekeepingPage />} />
              <Route path="/maintenance" element={<MaintenancePage />} />
              <Route path="/suppliers" element={<SuppliersPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/purchasing" element={<PurchasingPage />} />
              <Route path="/pos" element={<PosPage />} />
              <Route path="/laundry" element={<LaundryPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/sales-partners" element={<SalesPartnersPage />} />
              <Route path="/guest-relations" element={<GuestRelationsPage />} />
              <Route path="/night-audit" element={<NightAuditPage />} />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
