import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArchiveRestore, History, Pencil, Plus, Search, Truck as TruckIcon, UserPlus, Users } from 'lucide-react';
import { api, errMessage } from '../lib/api';
import type { Driver, DriverHistory, Truck, TruckHistory } from '../shared/types';
import { formatDate, formatMoney, isValidMobile } from '../shared/format';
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
} from '../components/ui';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/Confirm';

/** drivers.list() also returns the joined truck number. */
type DriverRow = Driver & { truck_number?: string };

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

function StatusCell({ archived }: { archived: number }) {
  if (archived) return <Badge value="Archived" />;
  return (
    <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
      Active
    </span>
  );
}

function StatCard({ label, value, tone = 'slate' }: { label: string; value: string; tone?: 'slate' | 'green' | 'red' }) {
  const tones = { slate: 'text-slate-900', green: 'text-green-700', red: 'text-red-600' } as const;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1.5 text-xl font-semibold ${tones[tone]}`}>{value}</p>
    </div>
  );
}

export default function Fleet() {
  const toast = useToast();
  const confirm = useConfirm();

  const [tab, setTab] = useState<'trucks' | 'drivers'>('trucks');

  // ---------- Trucks list ----------
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [trucksLoading, setTrucksLoading] = useState(true);
  const [truckSearch, setTruckSearch] = useState('');
  const [truckQuery, setTruckQuery] = useState('');
  const [truckArchived, setTruckArchived] = useState(false);
  const [truckTick, setTruckTick] = useState(0);
  const refreshTrucks = () => setTruckTick((t) => t + 1);

  // ---------- Trucks modal ----------
  const [truckModalOpen, setTruckModalOpen] = useState(false);
  const [truckEditing, setTruckEditing] = useState<Truck | null>(null);
  const [tNumber, setTNumber] = useState('');
  const [tOwner, setTOwner] = useState('');
  const [tMobile, setTMobile] = useState('');
  const [tNumberErr, setTNumberErr] = useState('');
  const [tMobileErr, setTMobileErr] = useState('');
  const [truckSaving, setTruckSaving] = useState(false);

  // ---------- Trucks history ----------
  const [truckHistId, setTruckHistId] = useState<number | null>(null);
  const [truckHist, setTruckHist] = useState<TruckHistory | null>(null);
  const [truckHistLoading, setTruckHistLoading] = useState(false);

  // ---------- Drivers list ----------
  const [drivers, setDrivers] = useState<DriverRow[]>([]);
  const [driversLoading, setDriversLoading] = useState(true);
  const [driverSearch, setDriverSearch] = useState('');
  const [driverQuery, setDriverQuery] = useState('');
  const [driverArchived, setDriverArchived] = useState(false);
  const [driverTick, setDriverTick] = useState(0);
  const refreshDrivers = () => setDriverTick((t) => t + 1);

  // ---------- Drivers modal ----------
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [driverEditing, setDriverEditing] = useState<Driver | null>(null);
  const [dName, setDName] = useState('');
  const [dMobile, setDMobile] = useState('');
  const [dTruckId, setDTruckId] = useState(''); // '' = no truck
  const [dNameErr, setDNameErr] = useState('');
  const [dMobileErr, setDMobileErr] = useState('');
  const [driverSaving, setDriverSaving] = useState(false);
  const [truckOptions, setTruckOptions] = useState<Truck[]>([]);

  // ---------- Drivers history ----------
  const [driverHistId, setDriverHistId] = useState<number | null>(null);
  const [driverHist, setDriverHist] = useState<DriverHistory | null>(null);
  const [driverHistLoading, setDriverHistLoading] = useState(false);

  // ---------- Debounced searches ----------
  useEffect(() => {
    const t = window.setTimeout(() => setTruckQuery(truckSearch.trim()), 300);
    return () => window.clearTimeout(t);
  }, [truckSearch]);

  useEffect(() => {
    const t = window.setTimeout(() => setDriverQuery(driverSearch.trim()), 300);
    return () => window.clearTimeout(t);
  }, [driverSearch]);

  // ---------- Loaders (only the active tab) ----------
  useEffect(() => {
    if (tab !== 'trucks') return;
    let alive = true;
    setTrucksLoading(true);
    api.trucks
      .list({ search: truckQuery || undefined, includeArchived: truckArchived })
      .then((rows) => {
        if (alive) setTrucks(rows);
      })
      .catch((e) => {
        if (alive) toast.error(errMessage(e));
      })
      .finally(() => {
        if (alive) setTrucksLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, truckQuery, truckArchived, truckTick]);

  useEffect(() => {
    if (tab !== 'drivers') return;
    let alive = true;
    setDriversLoading(true);
    api.drivers
      .list({ search: driverQuery || undefined, includeArchived: driverArchived })
      .then((rows) => {
        if (alive) setDrivers(rows as DriverRow[]);
      })
      .catch((e) => {
        if (alive) toast.error(errMessage(e));
      })
      .finally(() => {
        if (alive) setDriversLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, driverQuery, driverArchived, driverTick]);

  // ===================== TRUCKS =====================

  function openTruckAdd() {
    setTruckEditing(null);
    setTNumber('');
    setTOwner('');
    setTMobile('');
    setTNumberErr('');
    setTMobileErr('');
    setTruckModalOpen(true);
  }

  function openTruckEdit(t: Truck) {
    setTruckEditing(t);
    setTNumber(t.number);
    setTOwner(t.owner_name);
    setTMobile(t.owner_mobile);
    setTNumberErr('');
    setTMobileErr('');
    setTruckModalOpen(true);
  }

  async function saveTruck() {
    const number = tNumber.trim().toUpperCase();
    if (!number) {
      setTNumberErr('Registration number is required');
      return;
    }
    if (!isValidMobile(tMobile.trim())) {
      setTMobileErr('Enter a valid 10-digit mobile number');
      return;
    }
    setTNumberErr('');
    setTMobileErr('');
    setTruckSaving(true);
    try {
      const payload = { number, owner_name: tOwner.trim(), owner_mobile: tMobile.trim() };
      if (truckEditing) {
        await api.trucks.update(truckEditing.id, payload);
        toast.success('Truck updated');
      } else {
        await api.trucks.create(payload);
        toast.success('Truck added');
      }
      setTruckModalOpen(false);
      refreshTrucks();
    } catch (e) {
      // Duplicate registration number etc. — keep modal open with input intact
      toast.error(errMessage(e));
    } finally {
      setTruckSaving(false);
    }
  }

  async function doArchiveTruck(t: Truck) {
    const ok = await confirm({
      title: 'Archive truck?',
      message: `Truck ${t.number} will be hidden from lists and new bookings. Existing bookings stay untouched. You can restore it later.`,
      danger: true,
      confirmLabel: 'Archive',
    });
    if (!ok) return;
    try {
      await api.trucks.archive(t.id);
      toast.success('Truck archived');
      refreshTrucks();
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  async function doRestoreTruck(t: Truck) {
    try {
      await api.trucks.restore(t.id);
      toast.success('Truck restored');
      refreshTrucks();
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  async function openTruckHistory(id: number) {
    setTruckHistId(id);
    setTruckHist(null);
    setTruckHistLoading(true);
    try {
      setTruckHist(await api.trucks.history(id));
    } catch (e) {
      toast.error(errMessage(e));
      setTruckHistId(null);
    } finally {
      setTruckHistLoading(false);
    }
  }

  // ===================== DRIVERS =====================

  async function loadTruckOptions() {
    try {
      setTruckOptions(await api.trucks.list({ includeArchived: true }));
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  function openDriverAdd() {
    setDriverEditing(null);
    setDName('');
    setDMobile('');
    setDTruckId('');
    setDNameErr('');
    setDMobileErr('');
    setDriverModalOpen(true);
    void loadTruckOptions();
  }

  function openDriverEdit(d: Driver) {
    setDriverEditing(d);
    setDName(d.name);
    setDMobile(d.mobile);
    setDTruckId(d.truck_id ? String(d.truck_id) : '');
    setDNameErr('');
    setDMobileErr('');
    setDriverModalOpen(true);
    void loadTruckOptions();
  }

  async function saveDriver() {
    const name = dName.trim();
    if (!name) {
      setDNameErr('Driver name is required');
      return;
    }
    if (!isValidMobile(dMobile.trim())) {
      setDMobileErr('Enter a valid 10-digit mobile number');
      return;
    }
    setDNameErr('');
    setDMobileErr('');
    setDriverSaving(true);
    try {
      const payload = {
        name,
        mobile: dMobile.trim(),
        truck_id: dTruckId ? Number(dTruckId) : null,
      };
      if (driverEditing) {
        await api.drivers.update(driverEditing.id, payload);
        toast.success('Driver updated');
      } else {
        await api.drivers.create(payload);
        toast.success('Driver added');
      }
      setDriverModalOpen(false);
      refreshDrivers();
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setDriverSaving(false);
    }
  }

  async function doArchiveDriver(d: Driver) {
    const ok = await confirm({
      title: 'Archive driver?',
      message: `"${d.name}" will be hidden from lists and new bookings. Existing bookings stay untouched. You can restore later.`,
      danger: true,
      confirmLabel: 'Archive',
    });
    if (!ok) return;
    try {
      await api.drivers.archive(d.id);
      toast.success('Driver archived');
      refreshDrivers();
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  async function doRestoreDriver(d: Driver) {
    try {
      await api.drivers.restore(d.id);
      toast.success('Driver restored');
      refreshDrivers();
    } catch (e) {
      toast.error(errMessage(e));
    }
  }

  async function openDriverHistory(id: number) {
    setDriverHistId(id);
    setDriverHist(null);
    setDriverHistLoading(true);
    try {
      setDriverHist(await api.drivers.history(id));
    } catch (e) {
      toast.error(errMessage(e));
      setDriverHistId(null);
    } finally {
      setDriverHistLoading(false);
    }
  }

  // ===================== RENDER =====================

  const toolbarClass = 'mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3';

  return (
    <div>
      <PageHeader
        title="Trucks & Drivers"
        subtitle="Fleet register — trucks, owners and drivers."
      />

      {/* Segmented control */}
      <div className="mb-5 inline-flex rounded-lg border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setTab('trucks')}
          className={`flex items-center gap-2 rounded-md px-5 py-2 text-sm font-medium transition-colors ${
            tab === 'trucks' ? 'bg-green-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <TruckIcon size={16} />
          Trucks
        </button>
        <button
          type="button"
          onClick={() => setTab('drivers')}
          className={`flex items-center gap-2 rounded-md px-5 py-2 text-sm font-medium transition-colors ${
            tab === 'drivers' ? 'bg-green-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users size={16} />
          Drivers
        </button>
      </div>

      {/* ---------------- TRUCKS TAB ---------------- */}
      {tab === 'trucks' && (
        <>
          <div className={toolbarClass}>
            <div className="relative w-72 max-w-full">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={truckSearch}
                onChange={(e) => setTruckSearch(e.target.value)}
                placeholder="Search number, owner…"
                className="pl-9"
                aria-label="Search trucks"
              />
            </div>
            <div className="flex items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={truckArchived}
                  onChange={(e) => setTruckArchived(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-green-600"
                />
                Include archived
              </label>
              <Button onClick={openTruckAdd}>
                <Plus size={16} />
                Add Truck
              </Button>
            </div>
          </div>

          {trucksLoading ? (
            <Spinner label="Loading trucks…" />
          ) : trucks.length === 0 ? (
            <EmptyState
              icon={TruckIcon}
              title={truckQuery ? 'No trucks found' : 'No trucks yet'}
              message={truckQuery ? `Nothing matches “${truckQuery}”.` : 'Add your first truck to start creating bookings.'}
              action={
                !truckQuery && (
                  <Button onClick={openTruckAdd}>
                    <Plus size={16} />
                    Add Truck
                  </Button>
                )
              }
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px]">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className={TH}>Registration No</th>
                      <th className={TH}>Owner Name</th>
                      <th className={TH}>Owner Mobile</th>
                      <th className={TH}>Status</th>
                      <th className={`${TH} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {trucks.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/60">
                        <td className={`${TD} font-medium uppercase text-slate-900`}>{t.number}</td>
                        <td className={TD}>{t.owner_name || <span className="text-slate-400">—</span>}</td>
                        <td className={TD}>{t.owner_mobile || <span className="text-slate-400">—</span>}</td>
                        <td className={TD}>
                          <StatusCell archived={t.archived} />
                        </td>
                        <td className={TD}>
                          <div className="flex items-center justify-end gap-1">
                            <RowBtn title="Edit" onClick={() => openTruckEdit(t)}>
                              <Pencil size={16} />
                            </RowBtn>
                            <RowBtn title="History" onClick={() => openTruckHistory(t.id)}>
                              <History size={16} />
                            </RowBtn>
                            {t.archived ? (
                              <RowBtn title="Restore" onClick={() => doRestoreTruck(t)}>
                                <ArchiveRestore size={16} />
                              </RowBtn>
                            ) : (
                              <RowBtn title="Archive" onClick={() => doArchiveTruck(t)}>
                                <Archive size={16} />
                              </RowBtn>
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
        </>
      )}

      {/* ---------------- DRIVERS TAB ---------------- */}
      {tab === 'drivers' && (
        <>
          <div className={toolbarClass}>
            <div className="relative w-72 max-w-full">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={driverSearch}
                onChange={(e) => setDriverSearch(e.target.value)}
                placeholder="Search name, mobile, truck…"
                className="pl-9"
                aria-label="Search drivers"
              />
            </div>
            <div className="flex items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={driverArchived}
                  onChange={(e) => setDriverArchived(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-green-600"
                />
                Include archived
              </label>
              <Button onClick={openDriverAdd}>
                <UserPlus size={16} />
                Add Driver
              </Button>
            </div>
          </div>

          {driversLoading ? (
            <Spinner label="Loading drivers…" />
          ) : drivers.length === 0 ? (
            <EmptyState
              icon={Users}
              title={driverQuery ? 'No drivers found' : 'No drivers yet'}
              message={driverQuery ? `Nothing matches “${driverQuery}”.` : 'Add your first driver to assign to bookings.'}
              action={
                !driverQuery && (
                  <Button onClick={openDriverAdd}>
                    <UserPlus size={16} />
                    Add Driver
                  </Button>
                )
              }
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px]">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className={TH}>Name</th>
                      <th className={TH}>Mobile</th>
                      <th className={TH}>Associated Truck</th>
                      <th className={TH}>Status</th>
                      <th className={`${TH} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {drivers.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/60">
                        <td className={`${TD} font-medium text-slate-900`}>{d.name}</td>
                        <td className={TD}>{d.mobile || <span className="text-slate-400">—</span>}</td>
                        <td className={`${TD} uppercase`}>
                          {d.truck_number || <span className="text-slate-400">—</span>}
                        </td>
                        <td className={TD}>
                          <StatusCell archived={d.archived} />
                        </td>
                        <td className={TD}>
                          <div className="flex items-center justify-end gap-1">
                            <RowBtn title="Edit" onClick={() => openDriverEdit(d)}>
                              <Pencil size={16} />
                            </RowBtn>
                            <RowBtn title="History" onClick={() => openDriverHistory(d.id)}>
                              <History size={16} />
                            </RowBtn>
                            {d.archived ? (
                              <RowBtn title="Restore" onClick={() => doRestoreDriver(d)}>
                                <ArchiveRestore size={16} />
                              </RowBtn>
                            ) : (
                              <RowBtn title="Archive" onClick={() => doArchiveDriver(d)}>
                                <Archive size={16} />
                              </RowBtn>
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
        </>
      )}

      {/* ===================== TRUCK MODAL ===================== */}
      <Modal
        open={truckModalOpen}
        title={truckEditing ? `Edit Truck — ${truckEditing.number}` : 'Add Truck'}
        onClose={() => {
          if (!truckSaving) setTruckModalOpen(false);
        }}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTruckModalOpen(false)} disabled={truckSaving}>
              Cancel
            </Button>
            <Button onClick={saveTruck} disabled={truckSaving}>
              {truckSaving ? 'Saving…' : truckEditing ? 'Save Changes' : 'Add Truck'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Registration No" required error={tNumberErr} hint="Stored in upper case">
            <Input
              value={tNumber}
              onChange={(e) => {
                setTNumber(e.target.value.toUpperCase());
                if (tNumberErr) setTNumberErr('');
              }}
              placeholder="MH12 AB 1234"
              className="uppercase"
              autoFocus
            />
          </Field>
          <Field label="Owner Name">
            <Input value={tOwner} onChange={(e) => setTOwner(e.target.value)} placeholder="Owner name" />
          </Field>
          <Field label="Owner Mobile" error={tMobileErr} hint="10-digit Indian mobile number">
            <Input
              value={tMobile}
              onChange={(e) => {
                setTMobile(e.target.value);
                if (tMobileErr) setTMobileErr('');
              }}
              placeholder="9876543210"
              inputMode="tel"
            />
          </Field>
        </div>
      </Modal>

      {/* ===================== TRUCK HISTORY MODAL ===================== */}
      <Modal
        open={truckHistId !== null}
        title={truckHist ? `History — ${truckHist.truck.number}` : 'Truck History'}
        onClose={() => {
          setTruckHistId(null);
          setTruckHist(null);
        }}
        width="max-w-4xl"
        footer={
          <Button variant="secondary" onClick={() => setTruckHistId(null)}>
            Close
          </Button>
        }
      >
        {truckHistLoading ? (
          <Spinner label="Loading history…" />
        ) : truckHist ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <StatCard label="Total Freight" value={formatMoney(truckHist.total_freight_paise)} tone="green" />
              <StatCard
                label="Outstanding"
                value={formatMoney(truckHist.outstanding_paise)}
                tone={truckHist.outstanding_paise > 0 ? 'red' : 'green'}
              />
            </div>
            {truckHist.bookings.length === 0 ? (
              <EmptyState title="No bookings yet" message="This truck has not been used on any booking." />
            ) : (
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px]">
                    <thead className="border-b border-slate-200 bg-slate-50">
                      <tr>
                        <th className={TH}>Receipt</th>
                        <th className={TH}>Date</th>
                        <th className={TH}>Party</th>
                        <th className={`${TH} text-right`}>Freight</th>
                        <th className={`${TH} text-right`}>Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {truckHist.bookings.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50/60">
                          <td className={TD}>
                            <Link to={`/receipt/${b.id}`} className="font-medium text-green-700 hover:underline">
                              {b.receipt_no}
                            </Link>
                          </td>
                          <td className={`${TD} whitespace-nowrap text-slate-500`}>{formatDate(b.booking_date)}</td>
                          <td className={TD}>{b.party_name}</td>
                          <td className={`${TD} whitespace-nowrap text-right`}>{formatMoney(b.freight_paise)}</td>
                          <td
                            className={`${TD} whitespace-nowrap text-right font-medium ${
                              b.balance_paise > 0 ? 'text-red-600' : 'text-green-700'
                            }`}
                          >
                            {formatMoney(b.balance_paise)}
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

      {/* ===================== DRIVER MODAL ===================== */}
      <Modal
        open={driverModalOpen}
        title={driverEditing ? `Edit Driver — ${driverEditing.name}` : 'Add Driver'}
        onClose={() => {
          if (!driverSaving) setDriverModalOpen(false);
        }}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDriverModalOpen(false)} disabled={driverSaving}>
              Cancel
            </Button>
            <Button onClick={saveDriver} disabled={driverSaving}>
              {driverSaving ? 'Saving…' : driverEditing ? 'Save Changes' : 'Add Driver'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Name" required error={dNameErr}>
            <Input
              value={dName}
              onChange={(e) => {
                setDName(e.target.value);
                if (dNameErr) setDNameErr('');
              }}
              placeholder="Driver name"
              autoFocus
            />
          </Field>
          <Field label="Mobile" error={dMobileErr} hint="10-digit Indian mobile number">
            <Input
              value={dMobile}
              onChange={(e) => {
                setDMobile(e.target.value);
                if (dMobileErr) setDMobileErr('');
              }}
              placeholder="9876543210"
              inputMode="tel"
            />
          </Field>
          <Field label="Associated Truck" hint="Optional — leave empty for no truck">
            <Select value={dTruckId} onChange={(e) => setDTruckId(e.target.value)}>
              <option value="">— No truck —</option>
              {truckOptions.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.number}
                  {t.archived ? ' (archived)' : ''}
                  {t.owner_name ? ` — ${t.owner_name}` : ''}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Modal>

      {/* ===================== DRIVER HISTORY MODAL ===================== */}
      <Modal
        open={driverHistId !== null}
        title={driverHist ? `History — ${driverHist.driver.name}` : 'Driver History'}
        onClose={() => {
          setDriverHistId(null);
          setDriverHist(null);
        }}
        width="max-w-4xl"
        footer={
          <Button variant="secondary" onClick={() => setDriverHistId(null)}>
            Close
          </Button>
        }
      >
        {driverHistLoading ? (
          <Spinner label="Loading history…" />
        ) : driverHist ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatCard label="Total Freight" value={formatMoney(driverHist.total_freight_paise)} tone="green" />
              <StatCard
                label="Truck"
                value={driverHist.driver.truck_id ? 'Assigned' : 'Not assigned'}
              />
              <StatCard label="Bookings" value={String(driverHist.bookings.length)} />
            </div>
            {driverHist.bookings.length === 0 ? (
              <EmptyState title="No bookings yet" message="This driver has not been used on any booking." />
            ) : (
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px]">
                    <thead className="border-b border-slate-200 bg-slate-50">
                      <tr>
                        <th className={TH}>Receipt</th>
                        <th className={TH}>Date</th>
                        <th className={TH}>Party</th>
                        <th className={TH}>Truck</th>
                        <th className={`${TH} text-right`}>Freight</th>
                        <th className={`${TH} text-right`}>Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {driverHist.bookings.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50/60">
                          <td className={TD}>
                            <Link to={`/receipt/${b.id}`} className="font-medium text-green-700 hover:underline">
                              {b.receipt_no}
                            </Link>
                          </td>
                          <td className={`${TD} whitespace-nowrap text-slate-500`}>{formatDate(b.booking_date)}</td>
                          <td className={TD}>{b.party_name}</td>
                          <td className={`${TD} uppercase`}>{b.truck_number || '—'}</td>
                          <td className={`${TD} whitespace-nowrap text-right`}>{formatMoney(b.freight_paise)}</td>
                          <td
                            className={`${TD} whitespace-nowrap text-right font-medium ${
                              b.balance_paise > 0 ? 'text-red-600' : 'text-green-700'
                            }`}
                          >
                            {formatMoney(b.balance_paise)}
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
