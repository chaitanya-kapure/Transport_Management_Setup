import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Download,
  Eye,
  Pencil,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { api, errMessage } from '../lib/api';
import type { Booking, BookingQuery, PaymentStatus } from '../shared/types';
import { formatDate, formatMoney, today } from '../shared/format';
import { Badge, Button, EmptyState, Field, Input, PageHeader, Pagination, Select, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/Confirm';

const PAGE_SIZE = 25;
type SortKey = NonNullable<BookingQuery['sort_by']>;

const headers: { key?: SortKey; label: string; align?: 'right' }[] = [
  { key: 'receipt_no', label: 'Bill Number' },
  { label: 'L' },
  { label: 'W' },
  { key: 'booking_date', label: 'Date' },
  { key: 'party_name', label: 'Party Name' },
  { label: 'Truck Number' },
  { label: 'Driver Name' },
  { label: 'Loading' },
  { label: 'Unloading' },
  { key: 'freight_paise', label: 'Freight', align: 'right' },
  { key: 'commission_paise', label: 'Commission', align: 'right' },
  { key: 'balance_paise', label: 'Payment Status' },
];

function iconBtn(
  Icon: React.ComponentType<{ size?: number | string; className?: string }>,
  title: string,
  onClick: () => void,
  colorClass = 'text-slate-500 hover:text-green-700'
) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`rounded-md p-1.5 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-green-200 ${colorClass}`}
    >
      <Icon size={16} />
    </button>
  );
}

export default function AllBookings() {
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  // Dedicated ticket filters (§Search by date, truck no, receipt/No., L, W)
  const [truckNo, setTruckNo] = useState('');
  const [receiptNo, setReceiptNo] = useState('');
  const [lValue, setLValue] = useState('');
  const [wValue, setWValue] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | ''>('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<SortKey>('booking_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [reloadKey, setReloadKey] = useState(0);

  const [data, setData] = useState<{ items: Booking[]; total: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');

  // Debounce the free-text search (~300ms) and reset to page 1.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  // Load settings once for the date format.
  useEffect(() => {
    let cancelled = false;
    api.settings
      .getAll()
      .then((s) => {
        if (!cancelled) setDateFormat(s.date_format);
      })
      .catch(() => {
        /* default format is fine */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch bookings whenever the query changes.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const query: BookingQuery = {
      search: debouncedSearch.trim() || undefined,
      from: from || undefined,
      to: to || undefined,
      truck: truckNo.trim() || undefined,
      receipt_no: receiptNo.trim() || undefined,
      l: lValue.trim() || undefined,
      w: wValue.trim() || undefined,
      payment_status: paymentStatus || undefined,
      includeArchived,
      sort_by: sortBy,
      sort_dir: sortDir,
      page,
      page_size: PAGE_SIZE,
    };
    api.bookings
      .list(query)
      .then((res) => {
        if (!cancelled) setData({ items: res.items, total: res.total });
      })
      .catch((e) => {
        if (!cancelled) toast.error(errMessage(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, from, to, truckNo, receiptNo, lValue, wValue, paymentStatus, includeArchived, sortBy, sortDir, page, reloadKey]);

  const refresh = () => setReloadKey((k) => k + 1);

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const removeBooking = async (b: Booking) => {
    const ok = await confirm({
      danger: true,
      title: 'Delete booking',
      message: `Delete booking ${b.receipt_no} for ${b.party_name}? This will archive the booking — it will be hidden from lists unless "Include archived" is on, and can be restored later.`,
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    try {
      await api.bookings.archive(b.id);
      toast.success(`Booking ${b.receipt_no} archived`);
      refresh();
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  const restoreBooking = async (b: Booking) => {
    try {
      await api.bookings.restore(b.id);
      toast.success(`Booking ${b.receipt_no} restored`);
      refresh();
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  const exportCsv = () => {
    const rows = data?.items ?? [];
    if (rows.length === 0) {
      toast.info('There are no rows to export');
      return;
    }
    const headers = [
      'Bill Number',
      'L',
      'W',
      'Date',
      'Party Name',
      'Truck Number',
      'Driver Name',
      'Loading',
      'Unloading',
      'Freight',
      'Commission',
      'Balance',
      'Payment Status',
      'Status',
    ];
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines: string[] = [headers.map(esc).join(',')];
    for (const b of rows) {
      lines.push(
        [
          b.receipt_no,
          b.l_value || '',
          b.w_value || '',
          formatDate(b.booking_date, dateFormat),
          b.party_name,
          b.truck_number,
          b.driver_name,
          b.loading_location,
          b.unloading_location,
          (b.freight_paise / 100).toFixed(2),
          (b.commission_paise / 100).toFixed(2),
          (b.balance_paise / 100).toFixed(2),
          b.payment_status,
          b.archived ? 'Archived' : b.status,
        ]
          .map(esc)
          .join(',')
      );
    }
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookings-${today()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} row${rows.length === 1 ? '' : 's'} to CSV`);
  };

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const sortIcon = (key: SortKey) => {
    if (sortBy !== key) return <ChevronsUpDown size={13} className="text-slate-300" />;
    return sortDir === 'asc' ? (
      <ArrowUp size={13} className="text-green-700" />
    ) : (
      <ArrowDown size={13} className="text-green-700" />
    );
  };

  return (
    <div>
      <PageHeader
        title="All Bookings"
        subtitle="Search, sort and manage every booking"
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv} disabled={loading}>
              <Download size={16} />
              Export CSV
            </Button>
            <Button variant="secondary" onClick={refresh} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Refresh
            </Button>
            <Button onClick={() => navigate('/bookings/new')}>New Booking</Button>
          </>
        }
      />

      {/* Toolbar */}
      <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-4">
          <Field label="Search" className="min-w-[220px] flex-1">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Bill no, party, truck or driver"
            />
          </Field>
          <Field label="From">
            <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
          </Field>
          <Field label="To">
            <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
          </Field>
          <Field label="Truck No.">
            <Input
              value={truckNo}
              onChange={(e) => { setTruckNo(e.target.value.toUpperCase()); setPage(1); }}
              placeholder="MH12…"
              className="w-32 uppercase"
            />
          </Field>
          <Field label="Receipt No.">
            <Input
              value={receiptNo}
              onChange={(e) => { setReceiptNo(e.target.value); setPage(1); }}
              placeholder="TR-0001"
              className="w-32"
            />
          </Field>
          <Field label="L">
            <Input
              value={lValue}
              onChange={(e) => { setLValue(e.target.value); setPage(1); }}
              className="w-24"
            />
          </Field>
          <Field label="W">
            <Input
              value={wValue}
              onChange={(e) => { setWValue(e.target.value); setPage(1); }}
              className="w-24"
            />
          </Field>
          <Field label="Payment Status">
            <Select
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value as PaymentStatus | '');
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
            </Select>
          </Field>
          <label className="flex h-[38px] cursor-pointer items-center gap-2 pb-0.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => {
                setIncludeArchived(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-green-600 focus:ring-green-500"
            />
            Include archived
          </label>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <Spinner label="Loading bookings…" />
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No bookings found"
              message={
                debouncedSearch || from || to || truckNo || receiptNo || lValue || wValue || paymentStatus
                  ? 'No records match your filters. Try adjusting the search or clearing filters.'
                  : 'You have not created any bookings yet.'
              }
              action={
                <Button onClick={() => navigate('/bookings/new')}>Create Booking</Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-3 font-medium">Actions</th>
                  {headers.map((c) => (
                    <th key={c.label} className={`px-3 py-3 font-medium ${c.align === 'right' ? 'text-right' : ''}`}>
                      {c.key ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(c.key as SortKey)}
                          className={`inline-flex items-center gap-1 rounded focus:outline-none focus:ring-2 focus:ring-green-200 ${
                            c.align === 'right' ? 'flex-row-reverse' : ''
                          } hover:text-green-700`}
                          title={`Sort by ${c.label}`}
                        >
                          {c.label}
                          {sortIcon(c.key)}
                        </button>
                      ) : (
                        c.label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((b) => (
                  <tr key={b.id} className="text-slate-700 hover:bg-slate-50">
                    <td className="whitespace-nowrap px-3 py-2">
                      <div className="flex items-center gap-0.5">
                        {iconBtn(Eye, 'Open receipt', () => navigate(`/receipt/${b.id}`))}
                        {iconBtn(Printer, 'Print Mode A (complete ticket)', () => navigate(`/receipt/${b.id}?print=A`))}
                        {iconBtn(
                          Printer,
                          'Print Mode B (values only)',
                          () => navigate(`/receipt/${b.id}?print=B`),
                          'text-slate-500 hover:text-blue-700'
                        )}
                        {iconBtn(Pencil, 'Edit booking', () => navigate(`/bookings/${b.id}/edit`))}
                        {includeArchived && b.archived
                          ? iconBtn(RotateCcw, 'Restore booking', () => void restoreBooking(b), 'text-slate-500 hover:text-green-700')
                          : iconBtn(
                              Trash2,
                              'Delete (archive) booking',
                              () => void removeBooking(b),
                              'text-slate-500 hover:text-red-600'
                            )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-900">
                      {b.receipt_no}
                      {b.archived === 1 && (
                        <span className="ml-2">
                          <Badge value="Archived" />
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{b.l_value || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{b.w_value || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2">{formatDate(b.booking_date, dateFormat)}</td>
                    <td className="max-w-[180px] truncate px-3 py-2" title={b.party_name}>
                      {b.party_name}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{b.truck_number}</td>
                    <td className="max-w-[150px] truncate px-3 py-2" title={b.driver_name}>
                      {b.driver_name || '—'}
                    </td>
                    <td className="max-w-[150px] truncate px-3 py-2" title={b.loading_location}>
                      {b.loading_location || '—'}
                    </td>
                    <td className="max-w-[150px] truncate px-3 py-2" title={b.unloading_location}>
                      {b.unloading_location || '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums">
                      {formatMoney(b.freight_paise)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                      {formatMoney(b.commission_paise)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <Badge value={b.payment_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && items.length > 0 && (
          <div className="border-t border-slate-100 px-4">
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
          </div>
        )}
      </div>
    </div>
  );
}
