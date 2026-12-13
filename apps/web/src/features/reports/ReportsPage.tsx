import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader, DataTable } from '../../components/DataTable';
import { TextInput } from '../../components/Form';

type Tab = 'revenue' | 'payment-methods' | 'expenses' | 'occupancy' | 'booking-source';

const TABS: { key: Tab; label: string }[] = [
  { key: 'revenue', label: 'Revenue by Day' },
  { key: 'payment-methods', label: 'Payment Methods' },
  { key: 'expenses', label: 'Expense Summary' },
  { key: 'occupancy', label: 'Occupancy / ADR / RevPAR' },
  { key: 'booking-source', label: 'Booking Source' },
];

export function ReportsPage() {
  const { activeProperty } = useAuth();
  const [tab, setTab] = useState<Tab>('revenue');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const params = { ...(from ? { from } : {}), ...(to ? { to } : {}) };

  const revenueQuery = useQuery({
    queryKey: ['report-revenue', activeProperty?.id, from, to],
    queryFn: async () => (await api.get<{ date: string; total: number }[]>(`/properties/${activeProperty!.id}/reports/revenue-by-day`, { params })).data,
    enabled: !!activeProperty && tab === 'revenue',
  });

  const paymentMethodsQuery = useQuery({
    queryKey: ['report-payment-methods', activeProperty?.id, from, to],
    queryFn: async () => (await api.get<Record<string, number>>(`/properties/${activeProperty!.id}/reports/payment-methods`, { params })).data,
    enabled: !!activeProperty && tab === 'payment-methods',
  });

  const expensesQuery = useQuery({
    queryKey: ['report-expenses', activeProperty?.id, from, to],
    queryFn: async () =>
      (await api.get<{ byCategory: Record<string, number>; total: number }>(`/properties/${activeProperty!.id}/reports/expenses-summary`, { params })).data,
    enabled: !!activeProperty && tab === 'expenses',
  });

  const occupancyQuery = useQuery({
    queryKey: ['report-occupancy', activeProperty?.id, from, to],
    queryFn: async () =>
      (await api.get<{ date: string; occupancyPercent: number; roomsOccupied: number; roomsTotal: number; adr: number; revPAR: number }[]>(
        `/properties/${activeProperty!.id}/reports/occupancy`,
        { params },
      )).data,
    enabled: !!activeProperty && tab === 'occupancy',
  });

  const bookingSourceQuery = useQuery({
    queryKey: ['report-booking-source', activeProperty?.id, from, to],
    queryFn: async () =>
      (await api.get<Record<string, { count: number; estimatedRevenue: number }>>(`/properties/${activeProperty!.id}/reports/booking-source`, { params })).data,
    enabled: !!activeProperty && tab === 'booking-source',
  });

  if (!activeProperty) return null;

  return (
    <div>
      <PageHeader title="Reports" />

      <div className="flex items-center gap-3 mb-4">
        <TextInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="max-w-[160px]" />
        <span className="text-slate-400 text-sm">to</span>
        <TextInput type="date" value={to} onChange={(e) => setTo(e.target.value)} className="max-w-[160px]" />
      </div>

      <div className="flex gap-1 border-b border-slate-200 mb-4">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px ${
              tab === t.key ? 'border-brand text-brand' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'revenue' && (
        <DataTable
          rows={revenueQuery.data}
          isLoading={revenueQuery.isLoading}
          keyFn={(r) => r.date}
          emptyMessage="No invoiced revenue in this range."
          columns={[
            { header: 'Date', render: (r) => r.date },
            { header: 'Total', render: (r) => `GH₵${r.total.toFixed(2)}` },
          ]}
        />
      )}

      {tab === 'payment-methods' && (
        <DataTable
          rows={paymentMethodsQuery.data ? Object.entries(paymentMethodsQuery.data).map(([method, amount]) => ({ method, amount })) : []}
          isLoading={paymentMethodsQuery.isLoading}
          keyFn={(r) => r.method}
          emptyMessage="No payments in this range."
          columns={[
            { header: 'Method', render: (r) => r.method.replace(/_/g, ' ') },
            { header: 'Total', render: (r) => `GH₵${r.amount.toFixed(2)}` },
          ]}
        />
      )}

      {tab === 'expenses' && (
        <>
          <DataTable
            rows={expensesQuery.data ? Object.entries(expensesQuery.data.byCategory).map(([category, amount]) => ({ category, amount })) : []}
            isLoading={expensesQuery.isLoading}
            keyFn={(r) => r.category}
            emptyMessage="No approved expenses in this range."
            columns={[
              { header: 'Category', render: (r) => r.category.replace(/_/g, ' ') },
              { header: 'Total', render: (r) => `GH₵${r.amount.toFixed(2)}` },
            ]}
          />
          {expensesQuery.data && (
            <div className="mt-3 text-sm font-medium text-slate-700">Total: GH₵{expensesQuery.data.total.toFixed(2)}</div>
          )}
        </>
      )}

      {tab === 'occupancy' && (
        <DataTable
          rows={occupancyQuery.data}
          isLoading={occupancyQuery.isLoading}
          keyFn={(r) => r.date}
          emptyMessage="No completed night audits in this range — occupancy is sourced from Night Audit snapshots."
          columns={[
            { header: 'Date', render: (r) => r.date },
            { header: 'Occupancy', render: (r) => `${r.occupancyPercent}%` },
            { header: 'Rooms', render: (r) => `${r.roomsOccupied}/${r.roomsTotal}` },
            { header: 'ADR', render: (r) => `GH₵${r.adr.toFixed(2)}` },
            { header: 'RevPAR', render: (r) => `GH₵${r.revPAR.toFixed(2)}` },
          ]}
        />
      )}

      {tab === 'booking-source' && (
        <DataTable
          rows={bookingSourceQuery.data ? Object.entries(bookingSourceQuery.data).map(([source, v]) => ({ source, ...v })) : []}
          isLoading={bookingSourceQuery.isLoading}
          keyFn={(r) => r.source}
          emptyMessage="No reservations in this range."
          columns={[
            { header: 'Source', render: (r) => r.source.replace(/_/g, ' ') },
            { header: 'Bookings', render: (r) => r.count },
            { header: 'Est. Revenue', render: (r) => `GH₵${r.estimatedRevenue.toFixed(2)}` },
          ]}
        />
      )}
    </div>
  );
}
