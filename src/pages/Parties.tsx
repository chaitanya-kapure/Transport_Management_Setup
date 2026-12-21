import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArchiveRestore, History, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { api, errMessage } from '../lib/api';
import type { Party, PartyHistory } from '../shared/types';
import { formatDate, formatMoney, isValidMobile } from '../shared/format';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Spinner,
  Textarea,
} from '../components/ui';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/Confirm';

const TH = 'px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500';
const TD = 'px-4 py-3 text-sm text-slate-700';

function RowBtn({
  title,
  onClick,
  children,
  danger = false,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`rounded-md p-1.5 transition-colors ${
        danger
          ? 'text-slate-400 hover:bg-red-50 hover:text-red-600'
          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
      }`}
    >
      {children}
    </button>
  );
}

function StatCard({ label, value, tone = 'slate' }: { label: string; value: string; tone?: 'slate' | 'green' | 'red' }) {
  const tones = {
    slate: 'text-slate-900',
    green: 'text-green-700',
    red: 'text-red-600',
  } as const;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1.5 text-xl font-semibold ${tones[tone]}`}>{value}</p>
    </div>
  );
}

export default function Parties() {
  const toast = useToast();
  const confirm = useConfirm();

  // ---- list state ----
  const [items, setItems] = useState<Party[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  // ---- add / edit modal ----
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Party | null>(null);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [nameErr, setNameErr] = useState('');
  const [mobileErr, setMobileErr] = useState('');
  const [saving, setSaving] = useState(false);

  // ---- history modal ----
  const [historyId, setHistoryId] = useState<number | null>(null);
  const [history, setHistory] = useState<PartyHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Debounced search
  useEffect(() => {
    const t = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  // Load list
  useEffect(() => {
    let alive = true;
    setLoading(true);
    api.parties
      .list({ search: query || undefined, includeArchived })
      .then((rows) => {
        if (alive) setItems(rows);
      })
      .catch((e) => {
        if (alive) toast.error(errMessage(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, includeArchived, tick]);

  // ---- modal helpers ----
  function openAdd() {
    setEditing(null);
    setName('');
    setMobile('');
    setAddress('');
    setNameErr('');
    setMobileErr('');
    setModalOpen(true);
  }

  function openEdit(p: Party) {
    setEditing(p);
    setName(p.name);
    setMobile(p.mobile);
    setAddress(p.address);
    setNameErr('');
    setMobileErr('');
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
  }

  async function save() {
    const n = name.trim();
    const m = mobile.trim();
    if (!n) {
      setNameErr('Party name is required');
      return;
    }
    if (!isValidMobile(m)) {
      setMobileErr('Enter a valid 10-digit mobile number');
      return;
    }
    setNameErr('');
    setMobileErr('');
    setSaving(true);
    try {
      if (editing) {
        await api.parties.update(editing.id, { name: n, mobile: m, address: address.trim() });
        toast.success('Party updated');
      } else {
        await api.parties.create({ name: n, mobile: m, address: address.trim() });
        toast.success('Party added');
      }
      setModalOpen(false);
      refresh();
    } catch (e) {
      // Duplicate name etc. — keep the modal open with input intact
      toast.error(errMessage(e));
    } finally {
      setSaving(false);
    }
  }

  // ---- archive / restore / delete ----
  async function doArchive(p: Party) {
    const ok = await confirm({
      title: 'Archive party?',
      message: `"${p.name}" will be hidden from lists and new bookings. Existing bookings stay untouched. You can restore it later.`,
      danger: true,
      confirmLabel: 'Archive',
    });
    if (!ok) return;
    try {
      await api.parties.archive(p.id);
      toast.success('Party archived');
      refresh();
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  async function doRestore(p: Party) {
    try {
      await api.parties.restore(p.id);
      toast.success('Party restored');
      refresh();
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  async function doDelete(p: Party) {
    const ok = await confirm({
      title: 'Delete party?',
      message: `"${p.name}" will be removed from active lists. This is recoverable — the party can be restored later from the archived list.`,
      danger: true,
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    try {
      await api.parties.archive(p.id);
      toast.success('Party deleted');
      refresh();
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  // ---- history ----
  async function openHistory(id: number) {
    setHistoryId(id);
    setHistory(null);
    setHistoryLoading(true);
    try {
      setHistory(await api.parties.history(id));
    } catch (e) {
      toast.error(errMessage(e));
      setHistoryId(null);
    } finally {
      setHistoryLoading(false);
    }
  }

  function closeHistory() {
    setHistoryId(null);
    setHistory(null);
  }

  const hasRows = items.length > 0;

  return (
    <div>
      <PageHeader
        title="Parties / Customers"
        subtitle="Manage customers who book trucks — name, contact and history."
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div className="relative w-72 max-w-full">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, mobile, address…"
            className="pl-9"
            aria-label="Search parties"
          />
        </div>
        <div className="flex items-center gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-green-600"
            />
            Include archived
          </label>
          <Button onClick={openAdd}>
            <Plus size={16} />
            Add Party
          </Button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <Spinner label="Loading parties…" />
      ) : !hasRows ? (
        <EmptyState
          icon={Users}
          title={query || includeArchived ? 'No parties found' : 'No parties yet'}
          message={
            query
              ? `Nothing matches “${query}”. Try a different search.`
              : 'Add your first customer to start creating bookings.'
          }
          action={
            !query && (
              <Button onClick={openAdd}>
                <Plus size={16} />
                Add Party
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className={TH}>Name</th>
                  <th className={TH}>Mobile</th>
                  <th className={TH}>Address</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Created</th>
                  <th className={`${TH} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className={`${TD} font-medium text-slate-900`}>{p.name}</td>
                    <td className={TD}>{p.mobile || <span className="text-slate-400">—</span>}</td>
                    <td className={`${TD} max-w-[260px] truncate`} title={p.address}>
                      {p.address || <span className="text-slate-400">—</span>}
                    </td>
                    <td className={TD}>
                      {p.archived ? (
                        <Badge value="Archived" />
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                          Active
                        </span>
                      )}
                    </td>
                    <td className={`${TD} whitespace-nowrap text-slate-500`}>
                      {formatDate(p.created_at.slice(0, 10))}
                    </td>
                    <td className={TD}>
                      <div className="flex items-center justify-end gap-1">
                        <RowBtn title="Edit" onClick={() => openEdit(p)}>
                          <Pencil size={16} />
                        </RowBtn>
                        <RowBtn title="View history" onClick={() => openHistory(p.id)}>
                          <History size={16} />
                        </RowBtn>
                        {p.archived ? (
                          <RowBtn title="Restore" onClick={() => doRestore(p)}>
                            <ArchiveRestore size={16} />
                          </RowBtn>
                        ) : (
                          <>
                            <RowBtn title="Archive" onClick={() => doArchive(p)}>
                              <Archive size={16} />
                            </RowBtn>
                            <RowBtn title="Delete" danger onClick={() => doDelete(p)}>
                              <Trash2 size={16} />
                            </RowBtn>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit modal */}
      <Modal
        open={modalOpen}
        title={editing ? `Edit Party — ${editing.name}` : 'Add Party'}
        onClose={closeModal}
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Party'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Name" required error={nameErr}>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameErr) setNameErr('');
              }}
              placeholder="e.g. Sharma Traders"
              autoFocus
            />
          </Field>
          <Field label="Mobile" error={mobileErr} hint="10-digit Indian mobile number">
            <Input
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value);
                if (mobileErr) setMobileErr('');
              }}
              placeholder="9876543210"
              inputMode="tel"
            />
          </Field>
          <Field label="Address">
            <Textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Billing / pickup address"
            />
          </Field>
        </div>
      </Modal>

      {/* History modal */}
      <Modal
        open={historyId !== null}
        title={history ? `History — ${history.party.name}` : 'Party History'}
        onClose={closeHistory}
        width="max-w-4xl"
        footer={
          <Button variant="secondary" onClick={closeHistory}>
            Close
          </Button>
        }
      >
        {historyLoading ? (
          <Spinner label="Loading history…" />
        ) : history ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatCard label="Total Freight" value={formatMoney(history.total_freight_paise)} tone="green" />
              <StatCard label="Total Commission" value={formatMoney(history.total_commission_paise)} />
              <StatCard
                label="Outstanding"
                value={formatMoney(history.outstanding_paise)}
                tone={history.outstanding_paise > 0 ? 'red' : 'green'}
              />
            </div>

            {history.bookings.length === 0 ? (
              <EmptyState
                title="No bookings yet"
                message="This party has not been used on any booking."
              />
            ) : (
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px]">
                    <thead className="border-b border-slate-200 bg-slate-50">
                      <tr>
                        <th className={TH}>Receipt No</th>
                        <th className={TH}>Date</th>
                        <th className={TH}>Truck</th>
                        <th className={`${TH} text-right`}>Freight</th>
                        <th className={`${TH} text-right`}>Balance</th>
                        <th className={TH}>Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.bookings.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50/60">
                          <td className={TD}>
                            <Link
                              to={`/receipt/${b.id}`}
                              className="font-medium text-green-700 hover:underline"
                              title="Open receipt"
                            >
                              {b.receipt_no}
                            </Link>
                          </td>
                          <td className={`${TD} whitespace-nowrap text-slate-500`}>
                            {formatDate(b.booking_date)}
                          </td>
                          <td className={TD}>{b.truck_number || '—'}</td>
                          <td className={`${TD} whitespace-nowrap text-right`}>
                            {formatMoney(b.freight_paise)}
                          </td>
                          <td
                            className={`${TD} whitespace-nowrap text-right font-medium ${
                              b.balance_paise > 0 ? 'text-red-600' : 'text-green-700'
                            }`}
                          >
                            {formatMoney(b.balance_paise)}
                          </td>
                          <td className={TD}>
                            <Badge value={b.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
