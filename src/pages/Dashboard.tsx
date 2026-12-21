import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  IndianRupee,
  ListChecks,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { api, errMessage } from '../lib/api';
import type { DashboardStats } from '../shared/types';
import { formatDate, formatMoney, formatMonthLabel } from '../shared/format';
import { Badge, Button, EmptyState, PageHeader, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';

type Tone = 'slate' | 'blue' | 'indigo' | 'green' | 'emerald' | 'red' | 'amber';

const toneStyles: Record<Tone, { wrap: string; icon: string }> = {
  slate: { wrap: 'border-slate-200', icon: 'bg-slate-100 text-slate-600' },
  blue: { wrap: 'border-blue-200', icon: 'bg-blue-50 text-blue-600' },
  indigo: { wrap: 'border-indigo-200', icon: 'bg-indigo-50 text-indigo-600' },
  green: { wrap: 'border-green-200', icon: 'bg-green-50 text-green-600' },
  emerald: { wrap: 'border-emerald-200', icon: 'bg-emerald-50 text-emerald-600' },
  red: { wrap: 'border-red-200', icon: 'bg-red-50 text-red-600' },
  amber: { wrap: 'border-amber-200', icon: 'bg-amber-50 text-amber-600' },
};

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  tone: Tone;
}) {
  const t = toneStyles[tone];
  return (
    <div className={`rounded-lg border bg-white p-4 ${t.wrap}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <span className={`rounded-md p-1.5 ${t.icon}`}>
          <Icon size={15} />
        </span>
      </div>
      <p className="mt-2 truncate text-xl font-semibold tabular-nums text-slate-900" title={value}>
        {value}
      </p>
    </div>
  );
}

function SectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

export default function Dashboard() {
  const toast = useToast();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [s, settings] = await Promise.all([api.dashboard.stats(), api.settings.getAll()]);
        if (cancelled) return;
        setStats(s);
        setDateFormat(settings.date_format);
      } catch (e) {
        if (!cancelled) toast.error(errMessage(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div>
        <PageHeader title="Dashboard" />
        <Spinner label="Loading dashboard…" />
      </div>
    );
  }

  if (!stats) {
    return (
      <div>
        <PageHeader title="Dashboard" />
        <EmptyState
          title="Could not load dashboard"
          message="Something went wrong while loading statistics."
          action={<Button onClick={() => window.location.reload()}>Retry</Button>}
        />
      </div>
    );
  }

  const s = stats;
  const monthly = s.monthly_bookings ?? [];
  const maxCount = Math.max(1, ...monthly.map((m) => m.count));

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Overview of bookings, freight and payments"
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/bookings')}>
              <ListChecks size={16} />
              View All Bookings
            </Button>
            <Button onClick={() => navigate('/bookings/new')}>
              <Plus size={16} />
              New Booking
            </Button>
          </>
        }
      />

      {s.total_bookings === 0 && (
        <div className="mb-6 rounded-lg border border-green-200 bg-green-50 px-6 py-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-600 text-white">
            <Plus size={24} />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">No bookings yet — Create your first booking</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Start by adding your first transport booking. Receipts, payments and reports will be generated automatically.
          </p>
          <div className="mt-5">
            <Button onClick={() => navigate('/bookings/new')}>
              <Plus size={16} />
              Create your first booking
            </Button>
          </div>
        </div>
      )}

      {/* Summary cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Bookings" value={String(s.total_bookings)} icon={ListChecks} tone="slate" />
        <StatCard label="Today's Bookings" value={String(s.today_bookings)} icon={CalendarDays} tone="blue" />
        <StatCard label="This Month's Bookings" value={String(s.month_bookings)} icon={CalendarDays} tone="indigo" />
        <StatCard label="Total Freight" value={formatMoney(s.total_freight_paise)} icon={IndianRupee} tone="green" />
        <StatCard label="Total Commission" value={formatMoney(s.total_commission_paise)} icon={TrendingUp} tone="emerald" />
        <StatCard label="Pending Payments" value={formatMoney(s.pending_amount_paise)} icon={Wallet} tone="red" />
        <StatCard label="Received Payments" value={formatMoney(s.received_amount_paise)} icon={Wallet} tone="green" />
      </div>

      {s.total_bookings > 0 && (
        <>
          {/* Monthly charts + commission */}
          <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <SectionCard title="Monthly Booking Statistics">
                {monthly.length === 0 ? (
                  <EmptyState title="No monthly data" message="Booking statistics will appear here once you have bookings." />
                ) : (
                  <div className="overflow-x-auto">
                    <div className="min-w-[420px]">
                      <div className="flex h-44 items-end gap-3">
                        {monthly.map((m) => (
                          <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center justify-end">
                            <span className="mb-1 text-xs font-medium tabular-nums text-slate-600">{m.count}</span>
                            <div
                              className="w-full rounded-t bg-green-500 transition-all"
                              style={{ height: `${Math.max(6, Math.round((m.count / maxCount) * 130))}px` }}
                              title={`${formatMonthLabel(m.month)}: ${m.count} bookings · ${formatMoney(m.freight_paise)}`}
                            />
                          </div>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-3 border-t border-slate-100 pt-2">
                        {monthly.map((m) => (
                          <div key={m.month} className="min-w-0 flex-1 text-center">
                            <p className="truncate text-xs font-medium text-slate-600">{formatMonthLabel(m.month)}</p>
                            <p className="truncate text-[11px] tabular-nums text-slate-400" title={formatMoney(m.freight_paise)}>
                              {formatMoney(m.freight_paise)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </SectionCard>
            </div>

            <SectionCard title="Monthly Commission Summary">
              {monthly.length === 0 ? (
                <EmptyState title="No data" message="Commission totals will appear here." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {[...monthly]
                    .slice()
                    .reverse()
                    .map((m) => (
                      <li key={m.month} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="text-sm text-slate-700">{formatMonthLabel(m.month)}</span>
                        <span className="text-sm font-semibold tabular-nums text-slate-900">
                          {formatMoney(m.commission_paise)}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </SectionCard>
          </div>

          {/* Recent bookings */}
          <div className="mb-6">
            <SectionCard
              title="Recent Bookings"
              action={
                <button
                  type="button"
                  onClick={() => navigate('/bookings')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-green-700 hover:text-green-800 hover:underline"
                >
                  View all
                  <ArrowRight size={13} />
                </button>
              }
            >
              {s.recent_bookings.length === 0 ? (
                <EmptyState title="No bookings yet" message="Your latest bookings will appear here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-3 py-2 font-medium">Receipt No</th>
                        <th className="px-3 py-2 font-medium">Date</th>
                        <th className="px-3 py-2 font-medium">Party</th>
                        <th className="px-3 py-2 font-medium">Truck</th>
                        <th className="px-3 py-2 text-right font-medium">Freight</th>
                        <th className="px-3 py-2 font-medium">Payment Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {s.recent_bookings.map((b) => (
                        <tr
                          key={b.id}
                          tabIndex={0}
                          role="link"
                          onClick={() => navigate(`/receipt/${b.id}`)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') navigate(`/receipt/${b.id}`);
                          }}
                          className="cursor-pointer bg-white text-slate-700 hover:bg-green-50 focus:bg-green-50 focus:outline-none"
                        >
                          <td className="px-3 py-2.5 font-medium text-slate-900">{b.receipt_no}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(b.booking_date, dateFormat)}</td>
                          <td className="max-w-[200px] truncate px-3 py-2.5" title={b.party_name}>
                            {b.party_name}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs">{b.truck_number}</td>
                          <td className="px-3 py-2.5 text-right font-medium tabular-nums text-slate-900">
                            {formatMoney(b.freight_paise)}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge value={b.payment_status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          </div>

          {/* Recent transactions */}
          <SectionCard title="Recent Transactions">
            {s.recent_payments.length === 0 ? (
              <EmptyState title="No transactions yet" message="Payments received will appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Receipt No</th>
                      <th className="px-3 py-2 font-medium">Party</th>
                      <th className="px-3 py-2 font-medium">Method</th>
                      <th className="px-3 py-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {s.recent_payments.map((p) => (
                      <tr key={p.id} className="text-slate-700">
                        <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(p.paid_at, dateFormat)}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{p.receipt_no}</td>
                        <td className="max-w-[200px] truncate px-3 py-2.5" title={p.party_name}>
                          {p.party_name}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge value={p.method} />
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium tabular-nums text-slate-900">
                          {formatMoney(p.amount_paise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </>
      )}
    </div>
  );
}
