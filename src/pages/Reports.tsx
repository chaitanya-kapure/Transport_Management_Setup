import { useEffect, useState } from 'react';
import { BarChart3, FileDown, FileSpreadsheet, Play, Printer } from 'lucide-react';
import { api, errMessage } from '../lib/api';
import { formatDate, formatMoney, today } from '../shared/format';
import type { ReportResult, ReportRow, ReportType, Settings } from '../shared/types';
import { PageHeader, Button, Field, Input, Select, EmptyState, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';

/** Row/totals keys that hold integer paise — everything else is a plain value. */
const MONEY_KEYS = new Set([
  'freight',
  'commission',
  'collected',
  'outstanding',
  'amount',
  'total',
  'paid',
  'balance',
  'other_charges',
]);

const REPORT_TYPES: { value: ReportType; label: string }[] = [
  { value: 'daily_bookings', label: 'Daily Bookings' },
  { value: 'weekly_bookings', label: 'Weekly Bookings' },
  { value: 'monthly_bookings', label: 'Monthly Bookings' },
  { value: 'yearly_bookings', label: 'Yearly Bookings' },
  { value: 'commission', label: 'Commission' },
  { value: 'freight', label: 'Freight' },
  { value: 'payments', label: 'Payments' },
  { value: 'pending', label: 'Pending Payments' },
  { value: 'party_wise', label: 'Party-wise' },
  { value: 'truck_wise', label: 'Truck-wise' },
];

function firstOfMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function isMoneyKey(key: string): boolean {
  return MONEY_KEYS.has(key);
}

/** Render a single row cell as display text (money keys formatted with formatMoney). */
function cellText(row: ReportRow, key: string, symbol: string): string {
  const raw: string | number | null = row[key];
  if (raw == null) return '';
  if (isMoneyKey(key)) return formatMoney(Number(raw), symbol);
  return String(raw);
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export default function Reports() {
  const toast = useToast();
  const [type, setType] = useState<ReportType>('daily_bookings');
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(today());
  const [result, setResult] = useState<ReportResult | null>(null);
  const [running, setRunning] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);

  const symbol = settings?.currency_symbol || '₹';

  useEffect(() => {
    api.settings
      .getAll()
      .then(setSettings)
      .catch((e) => toast.error(errMessage(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run() {
    if (!from || !to) {
      toast.error('Select both From and To dates');
      return;
    }
    if (from > to) {
      toast.error('From date must be on or before To date');
      return;
    }
    setRunning(true);
    try {
      const res = await api.reports.run({ type, from, to });
      setResult(res);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setRunning(false);
    }
  }

  function exportCsv() {
    if (!result) return;
    const lines: string[] = [];
    // Header row
    lines.push(result.columns.map((c) => csvCell(c.label)).join(','));
    // Data rows
    for (const row of result.rows) {
      lines.push(result.columns.map((c) => csvCell(cellText(row, c.key, symbol))).join(','));
    }
    // Totals row
    lines.push(
      result.columns
        .map((c, i) => {
          if (!(c.key in result.totals)) return csvCell(i === 0 ? 'Total' : '');
          const value = result.totals[c.key];
          return csvCell(isMoneyKey(c.key) ? formatMoney(value, symbol) : String(value));
        })
        .join(',')
    );
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeTitle = result.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
    a.href = url;
    a.download = `${safeTitle || 'report'}_${result.from}_${result.to}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('CSV exported');
  }

  function paperOptions() {
    if (!settings) return null;
    return {
      paper_width_mm: settings.paper_width_mm,
      paper_height_mm: settings.paper_height_mm,
      landscape: settings.landscape === 1,
      margin_top_mm: settings.margin_top_mm,
      margin_right_mm: settings.margin_right_mm,
      margin_bottom_mm: settings.margin_bottom_mm,
      margin_left_mm: settings.margin_left_mm,
    };
  }

  async function printPage() {
    const opts = paperOptions();
    if (!opts) return;
    try {
      const res = await api.print.page({ ...opts, copies: 1, silent: false });
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  async function savePdf() {
    const opts = paperOptions();
    if (!opts) return;
    try {
      const res = await api.print.pdf(opts);
      if (res.canceled) toast.info(res.message);
      else if (res.path) toast.success(res.message);
      else toast.error(res.message);
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  const hasRows = !!result && result.rows.length > 0;

  return (
    <div>
      <PageHeader title="Reports" subtitle="Analyse bookings, freight, commission and payments" />

      {/* Filter toolbar — hidden when printing */}
      <div className="no-print mb-6 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-4">
          <Field label="Report Type" className="w-60">
            <Select value={type} onChange={(e) => setType(e.target.value as ReportType)}>
              {REPORT_TYPES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="From" className="w-44">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To" className="w-44">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Button onClick={run} disabled={running}>
            <Play size={15} />
            {running ? 'Running…' : 'Run Report'}
          </Button>
        </div>
      </div>

      {running && <Spinner label="Running report…" />}

      {!running && !result && (
        <EmptyState
          icon={BarChart3}
          title="No data for the selected period"
          message="Choose a report type and date range, then select Run Report."
        />
      )}

      {!running && result && result.rows.length === 0 && (
        <EmptyState
          icon={BarChart3}
          title="No data for the selected period"
          message={`${result.title} · ${formatDate(result.from)} – ${formatDate(result.to)}. Try a different date range.`}
        />
      )}

      {!running && hasRows && result && (
        <div>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{result.title}</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                {formatDate(result.from)} – {formatDate(result.to)} · {result.rows.length} row
                {result.rows.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={exportCsv}>
                <FileSpreadsheet size={15} />
                Export CSV
              </Button>
              <Button variant="secondary" onClick={printPage} disabled={!settings}>
                <Printer size={15} />
                Print
              </Button>
              <Button variant="secondary" onClick={savePdf} disabled={!settings}>
                <FileDown size={15} />
                Save PDF
              </Button>
            </div>
          </div>

          <div className="thin-scroll overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {result.columns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-4 py-3 ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                      scope="col"
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.rows.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    {result.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-2.5 text-slate-700 ${
                          col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                        }`}
                      >
                        {cellText(row, col.key, symbol)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                  {result.columns.map((col, i) => {
                    const hasTotal = col.key in result.totals;
                    const value = result.totals[col.key];
                    const text = !hasTotal
                      ? i === 0
                        ? 'Total'
                        : ''
                      : isMoneyKey(col.key)
                        ? formatMoney(value, symbol)
                        : String(value);
                    return (
                      <td
                        key={col.key}
                        className={`px-4 py-3 ${col.align === 'right' ? 'text-right tabular-nums' : 'text-left'}`}
                      >
                        {text}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
