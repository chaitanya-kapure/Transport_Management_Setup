import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Receipt, Trash2, Wallet } from 'lucide-react';
import { api, errMessage } from '../lib/api';
import type { Booking, DashboardStats, Payment, PaymentMethod } from '../shared/types';
import { formatDate, formatMoney, isValidAmount, paiseToInput, today, toPaise } from '../shared/format';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
  Textarea,
} from '../components/ui';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/Confirm';

const TH = 'px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500';
const TD = 'px-4 py-3 text-sm text-slate-700';

const METHODS: PaymentMethod[] = ['Cash', 'UPI', 'Bank Transfer', 'Other'];

function SummaryCard({
  label,
  value,
  hint,
  tone = 'slate',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'slate' | 'green' | 'red';
}) {
  const tones = { slate: 'text-slate-900', green: 'text-green-700', red: 'text-red-600' } as const;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold ${tones[tone]}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

export default function Payments() {
  const toast = useToast();
  const confirm = useConfirm();

  // ---- list state ----
  const [pending, setPending] = useState<Booking[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [bookingOptions, setBookingOptions] = useState<Booking[]>([]);
  const [receivedMonth, setReceivedMonth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  // ---- record payment modal ----
  const [recordFor, setRecordFor] = useState<Booking | null>(null);
  const [payDate, setPayDate] = useState(today());
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [remarks, setRemarks] = useState('');
  const [dateErr, setDateErr] = useState('');
  const [amountErr, setAmountErr] = useState('');
  const [saving, setSaving] = useState(false);

  // ---- payment history ----
  const [histBooking, setHistBooking] = useState(''); // booking id (string) or ''
  const [histPayments, setHistPayments] = useState<Payment[] | null>(null);
  const [histLoading, setHistLoading] = useState(false);
  const [histTick, setHistTick] = useState(0);

  // ---- load everything ----
  useEffect(() => {
    let alive = true;
    setLoading(true);

    const d = new Date();
    const monthStart = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;

    Promise.all([
      api.payments.pending(),
      api.dashboard.stats(),
      api.bookings.list({ page_size: 100, sort_by: 'booking_date', sort_dir: 'desc' }),
    ])
      .then(([pend, st, bk]) => {
        if (!alive) return;
        setPending(pend);
        setStats(st);
        setBookingOptions(bk.items);
      })
      .catch((e) => {
        if (alive) toast.error(errMessage(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    // Received this month (payments report for the current calendar month)
    api.reports
      .run({ type: 'payments', from: monthStart, to: today() })
      .then((rep) => {
        if (alive) setReceivedMonth(Number(rep.totals.amount ?? 0));
      })
      .catch(() => {
        if (alive) setReceivedMonth(0);
      });

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  // ---- payment history loader ----
  useEffect(() => {
    if (!histBooking) {
      setHistPayments(null);
      return;
    }
    const id = Number(histBooking);
    if (!id) {
      setHistPayments(null);
      return;
    }
    let alive = true;
    setHistLoading(true);
    api.payments
      .forBooking(id)
      .then((rows) => {
        if (alive) setHistPayments(rows);
      })
      .catch((e) => {
        if (alive) toast.error(errMessage(e));
      })
      .finally(() => {
        if (alive) setHistLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [histBooking, histTick]);

  // ---- record payment ----
  function openRecord(b: Booking) {
    setRecordFor(b);
    setPayDate(today());
    setAmount(b.balance_paise > 0 ? paiseToInput(b.balance_paise) : '');
    setMethod('Cash');
    setRemarks('');
    setDateErr('');
    setAmountErr('');
  }

  function closeRecord() {
    if (saving) return;
    setRecordFor(null);
  }

  async function savePayment() {
    if (!recordFor) return;
    const a = amount.trim();
    if (!payDate) {
      setDateErr('Payment date is required');
      return;
    }
    if (!a) {
      setAmountErr('Amount is required');
      return;
    }
    if (!isValidAmount(a)) {
      setAmountErr('Enter a valid amount, e.g. 1500.50');
      return;
    }
    const paise = toPaise(a);
    if (paise <= 0) {
      setAmountErr('Amount must be greater than zero');
      return;
    }
    if (paise > recordFor.balance_paise) {
      setAmountErr(`Amount exceeds outstanding balance of ${formatMoney(recordFor.balance_paise)}`);
      return;
    }
    setDateErr('');
    setAmountErr('');
    const bookingId = recordFor.id;
    setSaving(true);
    try {
      await api.payments.create({
        booking_id: bookingId,
        paid_at: payDate,
        amount_paise: paise,
        method,
        remarks: remarks.trim(),
      });
      toast.success('Payment recorded');
      setRecordFor(null);
      refresh();
      if (Number(histBooking) === bookingId) setHistTick((t) => t + 1);
    } catch (e) {
      // Server-side validation (e.g. exceeds outstanding) — keep modal open with input intact
      toast.error(errMessage(e));
    } finally {
      setSaving(false);
    }
  }

  // ---- delete payment ----
  async function deletePayment(p: Payment) {
    const ok = await confirm({
      title: 'Delete payment?',
      message:
        'This will reduce the recorded payment and increase the balance of this booking. Continue?',
      danger: true,
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    try {
      await api.payments.remove(p.id);
      toast.success('Payment deleted');
      setHistTick((t) => t + 1);
      refresh();
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  const outstandingTotal = pending.reduce((s, b) => s + b.balance_paise, 0);
  const selectedBooking = histBooking ? bookingOptions.find((b) => b.id === Number(histBooking)) : undefined;
  const monthLabel = new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle="Collect outstanding freight, review receipts and manage payment history."
      />

      {/* ---------- Summary cards ---------- */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Outstanding Total"
          value={formatMoney(outstandingTotal)}
          hint={`${pending.length} booking${pending.length === 1 ? '' : 's'} with balance`}
          tone={outstandingTotal > 0 ? 'red' : 'green'}
        />
        <SummaryCard
          label="Pending Payments"
          value={String(pending.length)}
          hint="Bookings with balance greater than zero"
        />
        <SummaryCard label={`Received — ${monthLabel}`} value={formatMoney(receivedMonth)} tone="green" hint="Payments recorded this calendar month" />
        <SummaryCard
          label="Total Received (all time)"
          value={formatMoney(stats?.received_amount_paise ?? 0)}
          hint="Sum of every recorded payment"
        />
      </div>

      {loading ? (
        <Spinner label="Loading payments…" />
      ) : (
        <>
          {/* ---------- Pending payments ---------- */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Pending Payments</h2>
                <p className="text-xs text-slate-500">Bookings with an outstanding balance</p>
              </div>
              <Badge value={`${pending.length} pending`} />
            </div>

            {pending.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={Wallet}
                  title="No pending payments"
                  message="Every booking is fully paid. Nice work!"
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px]">
                  <thead className="border-b border-slate-200 bg-white">
                    <tr>
                      <th className={TH}>Receipt No</th>
                      <th className={TH}>Date</th>
                      <th className={TH}>Party</th>
                      <th className={TH}>Truck</th>
                      <th className={`${TH} text-right`}>Total</th>
                      <th className={`${TH} text-right`}>Paid</th>
                      <th className={`${TH} text-right`}>Balance</th>
                      <th className={`${TH} text-right`}>Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pending.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/60">
                        <td className={TD}>
                          <Link to={`/receipt/${b.id}`} className="font-medium text-green-700 hover:underline">
                            {b.receipt_no}
                          </Link>
                        </td>
                        <td className={`${TD} whitespace-nowrap text-slate-500`}>
                          {formatDate(b.booking_date)}
                        </td>
                        <td className={TD}>
                          <span className="font-medium text-slate-900">{b.party_name}</span>
                        </td>
                        <td className={`${TD} uppercase`}>{b.truck_number || '—'}</td>
                        <td className={`${TD} whitespace-nowrap text-right`}>
                          {formatMoney(b.total_payable_paise)}
                        </td>
                        <td className={`${TD} whitespace-nowrap text-right text-slate-500`}>
                          {formatMoney(b.paid_paise)}
                        </td>
                        <td className={`${TD} whitespace-nowrap text-right font-semibold text-red-600`}>
                          {formatMoney(b.balance_paise)}
                        </td>
                        <td className={`${TD} text-right`}>
                          <Button variant="primary" onClick={() => openRecord(b)}>
                            <Plus size={15} />
                            Record Payment
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ---------- Payment history ---------- */}
          <div className="mt-8 overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Payment History</h2>
                <p className="text-xs text-slate-500">Pick a booking to see every payment recorded against it</p>
              </div>
              <div className="w-80 max-w-full">
                <Select
                  value={histBooking}
                  onChange={(e) => setHistBooking(e.target.value)}
                  aria-label="Select a booking"
                >
                  <option value="">Select a booking…</option>
                  {bookingOptions.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.receipt_no} — {b.party_name}
                      {b.balance_paise > 0 ? ` (${formatMoney(b.balance_paise)} due)` : ''}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="p-5">
              {!histBooking ? (
                <EmptyState
                  icon={Receipt}
                  title="Select a booking"
                  message="Choose a booking above to view its payments."
                />
              ) : histLoading ? (
                <Spinner label="Loading payments…" />
              ) : !histPayments || histPayments.length === 0 ? (
                <EmptyState
                  icon={Receipt}
                  title="No payments recorded"
                  message={
                    selectedBooking
                      ? `${selectedBooking.receipt_no} has no payments yet.`
                      : 'This booking has no payments yet.'
                  }
                  action={
                    selectedBooking && selectedBooking.balance_paise > 0 ? (
                      <Button onClick={() => openRecord(selectedBooking)}>
                        <Plus size={16} />
                        Record Payment
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="space-y-4">
                  {selectedBooking && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-lg border border-slate-200 p-3">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total</p>
                        <p className="mt-1 text-base font-semibold text-slate-900">
                          {formatMoney(selectedBooking.total_payable_paise)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 p-3">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Paid</p>
                        <p className="mt-1 text-base font-semibold text-green-700">
                          {formatMoney(selectedBooking.paid_paise)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 p-3">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Balance</p>
                        <p
                          className={`mt-1 text-base font-semibold ${
                            selectedBooking.balance_paise > 0 ? 'text-red-600' : 'text-green-700'
                          }`}
                        >
                          {formatMoney(selectedBooking.balance_paise)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 p-3">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Payments</p>
                        <p className="mt-1 text-base font-semibold text-slate-900">{histPayments.length}</p>
                      </div>
                    </div>
                  )}

                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[720px]">
                        <thead className="border-b border-slate-200 bg-slate-50">
                          <tr>
                            <th className={TH}>Date</th>
                            <th className={`${TH} text-right`}>Amount</th>
                            <th className={TH}>Method</th>
                            <th className={TH}>Remarks</th>
                            <th className={`${TH} text-right`}>Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {histPayments.map((p) => (
                            <tr key={p.id} className="hover:bg-slate-50/60">
                              <td className={`${TD} whitespace-nowrap text-slate-500`}>
                                {formatDate(p.paid_at)}
                              </td>
                              <td className={`${TD} whitespace-nowrap text-right font-medium text-slate-900`}>
                                {formatMoney(p.amount_paise)}
                              </td>
                              <td className={TD}>{p.method}</td>
                              <td className={`${TD} text-slate-500`}>{p.remarks || <span className="text-slate-400">—</span>}</td>
                              <td className={`${TD} text-right`}>
                                <div className="flex items-center justify-end">
                                  <button
                                    type="button"
                                    title="Delete payment"
                                    aria-label="Delete payment"
                                    onClick={() => deletePayment(p)}
                                    className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ---------- Record payment modal ---------- */}
      <Modal
        open={recordFor !== null}
        title={recordFor ? `Record Payment — ${recordFor.receipt_no}` : 'Record Payment'}
        onClose={closeRecord}
        footer={
          <>
            <Button variant="secondary" onClick={closeRecord} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={savePayment} disabled={saving}>
              {saving ? 'Saving…' : 'Record Payment'}
            </Button>
          </>
        }
      >
        {recordFor && (
          <div className="space-y-4">
            {/* Booking summary */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">{recordFor.receipt_no}</span>
                <Badge value={recordFor.payment_status} />
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {recordFor.party_name} · {recordFor.truck_number || 'No truck'}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Total</p>
                  <p className="font-semibold text-slate-900">
                    {formatMoney(recordFor.total_payable_paise)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Paid</p>
                  <p className="font-semibold text-green-700">{formatMoney(recordFor.paid_paise)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Balance</p>
                  <p className="font-semibold text-red-600">{formatMoney(recordFor.balance_paise)}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Payment Date" required error={dateErr}>
                <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
              </Field>
              <Field
                label="Amount (₹)"
                required
                error={amountErr}
                hint={`Outstanding: ${formatMoney(recordFor.balance_paise)}`}
              >
                <Input
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (amountErr) setAmountErr('');
                  }}
                  placeholder="0.00"
                  inputMode="decimal"
                  autoFocus
                />
              </Field>
            </div>

            <Field label="Method" required>
              <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Remarks">
              <Textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional note, e.g. UPI ref no."
              />
            </Field>
          </div>
        )}
      </Modal>
    </div>
  );
}
