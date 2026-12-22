import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { openDatabase, closeDatabase, getDb, getDbPath } from '../electron/db/connection';
import * as settings from '../electron/repos/settings';
import * as parties from '../electron/repos/parties';
import * as trucks from '../electron/repos/trucks';
import * as drivers from '../electron/repos/drivers';
import * as bookings from '../electron/repos/bookings';
import * as payments from '../electron/repos/payments';
import * as dashboard from '../electron/repos/dashboard';
import * as reports from '../electron/repos/reports';
import * as backup from '../electron/services/backup';

let tmpDir = '';

beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-test-'));
  openDatabase(path.join(tmpDir, 'test.db'));
  backup.initBackupService(tmpDir);
});

afterAll(() => {
  closeDatabase();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function baseBooking(overrides: Record<string, unknown> = {}) {
  return {
    booking_date: '2026-01-15',
    party_name: 'Shri Traders',
    party_mobile: '9876543210',
    truck_number: 'MH12AB1234',
    loading_location: 'Mumbai',
    unloading_location: 'Pune',
    freight_paise: 100000, // ₹1000
    other_charges_paise: 0,
    commission_paise: 5000,
    advance_paise: 0,
    ...overrides,
  } as any;
}

describe('database initialisation', () => {
  it('creates all required tables', () => {
    const rows = getDb()
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as { name: string }[];
    const names = rows.map((r) => r.name);
    for (const t of ['bookings', 'parties', 'trucks', 'drivers', 'payments', 'settings', 'audit_logs']) {
      expect(names).toContain(t);
    }
  });

  it('enforces foreign keys', () => {
    const fk = getDb().pragma('foreign_keys', { simple: true });
    expect(fk).toBe(1);
  });

  it('applies schema migration', () => {
    const row = getDb().prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as { v: number };
    expect(row.v).toBeGreaterThanOrEqual(1);
  });
});

describe('settings', () => {
  it('returns defaults on a fresh database', () => {
    const s = settings.getSettings();
    expect(s.receipt_prefix).toBe('TR-');
    expect(s.receipt_next).toBe(1);
    expect(s.currency_symbol).toBe('₹');
  });

  it('persists updates and numeric coercion', () => {
    settings.updateSettings({ business_name: 'Sai Transport', receipt_padding: 5, default_copies: 2 });
    const s = settings.getSettings();
    expect(s.business_name).toBe('Sai Transport');
    expect(s.receipt_padding).toBe(5);
    expect(s.default_copies).toBe(2);
    settings.updateSettings({ receipt_padding: 4, default_copies: 1 });
  });

  it('ignores unknown keys', () => {
    settings.updateSettings({ evil_key: 'x' } as any);
    expect((settings.getSettings() as any).evil_key).toBeUndefined();
  });
});

describe('receipt number generation', () => {
  it('produces sequential unique receipt numbers', () => {
    settings.updateSettings({ receipt_prefix: 'TR-', receipt_next: 1, receipt_padding: 4 });
    expect(bookings.previewReceiptNo()).toBe('TR-0001');
    const b1 = bookings.createBooking(baseBooking());
    expect(b1.receipt_no).toBe('TR-0001');
    expect(bookings.previewReceiptNo()).toBe('TR-0002');
    const b2 = bookings.createBooking(baseBooking({ party_name: 'Other Party' }));
    expect(b2.receipt_no).toBe('TR-0002');
    // uniqueness enforced by the database
    expect(() =>
      getDb()
        .prepare('INSERT INTO bookings (receipt_no, booking_date, party_name) VALUES (?, ?, ?)')
        .run('TR-0001', '2026-01-01', 'dup')
    ).toThrow();
  });

  it('skips already-used numbers after manual settings rollback', () => {
    settings.updateSettings({ receipt_next: 1 }); // simulate user rolling the counter back
    const b = bookings.createBooking(baseBooking({ party_name: 'Gap Test' }));
    expect(b.receipt_no).toBe('TR-0003'); // TR-0001/2 exist, so it must skip
    settings.updateSettings({ receipt_next: 100 });
  });
});

describe('booking creation & money math', () => {
  it('computes totals, balance and status correctly', () => {
    const b = bookings.createBooking(
      baseBooking({ freight_paise: 123400, other_charges_paise: 1600, commission_paise: 7000, advance_paise: 50000 })
    );
    expect(b.total_payable_paise).toBe(125000); // freight + other, commission excluded
    expect(b.paid_paise).toBe(50000);
    expect(b.balance_paise).toBe(75000);
    expect(b.payment_status).toBe('partial');
    // commission must never be part of the customer payable
    expect(b.total_payable_paise).not.toBe(125000 + 7000);
  });

  it('marks fully paid bookings', () => {
    const b = bookings.createBooking(baseBooking({ freight_paise: 20000, advance_paise: 20000 }));
    expect(b.balance_paise).toBe(0);
    expect(b.payment_status).toBe('paid');
  });

  it('creates an advance payment record', () => {
    const b = bookings.createBooking(baseBooking({ freight_paise: 90000, advance_paise: 40000 }));
    const pays = payments.paymentsForBooking(b.id);
    expect(pays).toHaveLength(1);
    expect(pays[0].amount_paise).toBe(40000);
    expect(pays[0].method).toBe('Cash');
  });

  it('accepts blank optional fields but rejects malformed values', () => {
    // Every ticket field is optional: a fully blank booking must save.
    const blank = bookings.createBooking(
      baseBooking({ party_name: '', truck_number: '', booking_date: '', freight_paise: 0, advance_paise: 500 })
    );
    expect(blank.id).toBeGreaterThan(0);
    expect(blank.party_name).toBe('');
    expect(blank.truck_number).toBe('');
    expect(blank.booking_date).toBe('');
    expect(blank.receipt_no).toMatch(/^TR-\d+$/); // numbering still automatic
    expect(blank.paid_paise).toBe(500);
    expect(payments.paymentsForBooking(blank.id)).toHaveLength(1); // advance row survived a blank date

    // Values that ARE entered must still be valid.
    expect(() => bookings.createBooking(baseBooking({ booking_date: '15/01/2026' }))).toThrow('date');
    expect(() => bookings.createBooking(baseBooking({ freight_paise: -5 }))).toThrow('Invalid amount');
  });

  it('updates a booking and recalculates money', () => {
    const b = bookings.createBooking(baseBooking({ freight_paise: 100000, advance_paise: 30000 }));
    const updated = bookings.updateBooking(b.id, {
      booking_date: '2026-01-20',
      party_name: 'Shri Traders',
      truck_number: 'MH12AB1234',
      freight_paise: 150000,
      other_charges_paise: 5000,
    });
    expect(updated.total_payable_paise).toBe(155000);
    expect(updated.paid_paise).toBe(30000);
    expect(updated.balance_paise).toBe(125000);
    expect(updated.payment_status).toBe('partial');
    expect(updated.booking_date).toBe('2026-01-20');
  });
});

describe('original ticket fields (schema v2)', () => {
  it('migrated the new ticket columns', () => {
    const cols = (getDb().prepare('PRAGMA table_info(bookings)').all() as { name: string }[]).map((c) => c.name);
    for (const col of [
      'receiver_name',
      'goods_marks',
      'rate_paise',
      'insurance_paise',
      'mandi_charges_paise',
      'foam_charges_paise',
    ]) {
      expect(cols).toContain(col);
    }
    const ver = (getDb().prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as { v: number }).v;
    expect(ver).toBeGreaterThanOrEqual(2);
  });

  it('stores every variable field of the ticket and totals किराया charges', () => {
    const b = bookings.createBooking(
      baseBooking({
        receiver_name: 'Kosli Traders',
        goods_marks: 'RS',
        quantity: '144',
        rate_paise: 48000, // ₹480
        freight_paise: 6912000, // ₹69120
        insurance_paise: 250000, // ₹2500
        mandi_charges_paise: 50000, // ₹500
        foam_charges_paise: 0,
        advance_paise: 0,
      })
    );
    expect(b.receiver_name).toBe('Kosli Traders');
    expect(b.goods_marks).toBe('RS');
    expect(b.quantity).toBe('144');
    expect(b.rate_paise).toBe(48000);
    // भाड़ा + बीमा + मंडी खर्च = टोटल (commission still excluded)
    expect(b.total_payable_paise).toBe(6912000 + 250000 + 50000);
    expect(b.balance_paise).toBe(7212000);

    const upd = bookings.updateBooking(b.id, {
      booking_date: b.booking_date,
      party_name: b.party_name,
      truck_number: b.truck_number,
      freight_paise: 6912000,
      insurance_paise: 250000,
      mandi_charges_paise: 50000,
      foam_charges_paise: 10000,
      receiver_name: 'Updated Receiver',
    });
    expect(upd.total_payable_paise).toBe(6912000 + 250000 + 50000 + 10000);
    expect(upd.receiver_name).toBe('Updated Receiver');
    expect(upd.other_charges_paise).toBe(0);
  });
});

describe('ticket serial boxes L/W (schema v3)', () => {
  it('migrated the L/W columns and their indexes', () => {
    const cols = (getDb().prepare('PRAGMA table_info(bookings)').all() as { name: string }[]).map((c) => c.name);
    expect(cols).toContain('l_value');
    expect(cols).toContain('w_value');
    const idx = (getDb().prepare("SELECT name FROM sqlite_master WHERE type='index'").all() as { name: string }[]).map(
      (r) => r.name
    );
    expect(idx).toContain('idx_bookings_l');
    expect(idx).toContain('idx_bookings_w');
    const ver = (getDb().prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as { v: number }).v;
    expect(ver).toBeGreaterThanOrEqual(3);
  });

  it('stores L/W on create and update', () => {
    const b = bookings.createBooking(baseBooking({ l_value: ' 15035 ', w_value: '15035.' }));
    expect(b.l_value).toBe('15035');
    expect(b.w_value).toBe('15035.');

    const upd = bookings.updateBooking(b.id, {
      booking_date: b.booking_date,
      party_name: b.party_name,
      truck_number: b.truck_number,
      freight_paise: b.freight_paise,
      l_value: 'L-2',
      w_value: 'W-2',
    });
    expect(upd.l_value).toBe('L-2');
    expect(upd.w_value).toBe('W-2');
  });

  it('searches by truck no, receipt no, L and W', () => {
    const b = bookings.createBooking(
      baseBooking({ truck_number: 'GJ01XY9876', l_value: 'L777', w_value: 'W888' })
    );
    const ids = (q: Parameters<typeof bookings.listBookings>[0]) =>
      bookings.listBookings(q).items.map((x) => x.id);

    expect(ids({ truck: 'GJ01' })).toContain(b.id);
    expect(ids({ receipt_no: b.receipt_no })).toContain(b.id);
    expect(ids({ l: 'L77' })).toContain(b.id);
    expect(ids({ w: 'W88' })).toContain(b.id);
    expect(bookings.listBookings({ l: 'no-such-L' }).total).toBe(0);
  });
});

describe('verified ticket paper size (schema v4)', () => {
  it('uses 254 x 190.5 mm with zero print margins', () => {
    const s = settings.getSettings();
    expect(s.paper_width_mm).toBeCloseTo(254, 1);
    expect(s.paper_height_mm).toBeCloseTo(190.5, 1);
    expect(s.margin_top_mm).toBe(0);
    expect(s.margin_right_mm).toBe(0);
    expect(s.margin_bottom_mm).toBe(0);
    expect(s.margin_left_mm).toBe(0);
    const ver = (getDb().prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as { v: number }).v;
    expect(ver).toBeGreaterThanOrEqual(4);
  });
});

describe('payments', () => {
  it('supports partial payments and outstanding balance', () => {
    const b = bookings.createBooking(baseBooking({ freight_paise: 100000, advance_paise: 0 }));
    const r1 = payments.createPayment({
      booking_id: b.id,
      paid_at: '2026-01-16',
      amount_paise: 40000,
      method: 'UPI',
    });
    expect(r1.booking.paid_paise).toBe(40000);
    expect(r1.booking.balance_paise).toBe(60000);
    expect(r1.booking.payment_status).toBe('partial');

    const r2 = payments.createPayment({
      booking_id: b.id,
      paid_at: '2026-01-17',
      amount_paise: 60000,
      method: 'Cash',
    });
    expect(r2.booking.balance_paise).toBe(0);
    expect(r2.booking.payment_status).toBe('paid');
    expect(payments.paymentsForBooking(b.id)).toHaveLength(2);
  });

  it('prevents paying more than the outstanding balance', () => {
    const b = bookings.createBooking(baseBooking({ freight_paise: 50000 }));
    expect(() =>
      payments.createPayment({ booking_id: b.id, paid_at: '2026-01-16', amount_paise: 50001, method: 'Cash' })
    ).toThrow('exceeds outstanding balance');
  });

  it('rejects non-positive amounts', () => {
    const b = bookings.createBooking(baseBooking({ freight_paise: 50000 }));
    expect(() =>
      payments.createPayment({ booking_id: b.id, paid_at: '2026-01-16', amount_paise: 0, method: 'Cash' })
    ).toThrow('greater than zero');
  });

  it('recalculates when a payment is deleted', () => {
    const b = bookings.createBooking(baseBooking({ freight_paise: 80000, advance_paise: 80000 }));
    expect(b.payment_status).toBe('paid');
    const pay = payments.paymentsForBooking(b.id)[0];
    const after = payments.removePayment(pay.id);
    expect(after.paid_paise).toBe(0);
    expect(after.balance_paise).toBe(80000);
    expect(after.payment_status).toBe('pending');
  });

  it('lists bookings with outstanding balances', () => {
    const pending = payments.pendingBookings();
    expect(pending.length).toBeGreaterThan(0);
    expect(pending.every((b) => b.balance_paise > 0)).toBe(true);
  });
});

describe('booking retrieval, search & archival', () => {
  it('filters by search term across receipt/party/truck/driver', () => {
    const byReceipt = bookings.listBookings({ search: 'TR-0001' });
    expect(byReceipt.items.length).toBeGreaterThanOrEqual(1);
    expect(byReceipt.items[0].receipt_no).toBe('TR-0001');

    const byParty = bookings.listBookings({ search: 'Shri Traders' });
    expect(byParty.total).toBeGreaterThan(0);

    const byTruck = bookings.listBookings({ search: 'MH12AB1234' });
    expect(byTruck.total).toBeGreaterThan(0);
  });

  it('filters by date range and payment status', () => {
    const r = bookings.listBookings({ from: '2026-01-01', to: '2026-01-31' });
    expect(r.items.every((b) => b.booking_date >= '2026-01-01' && b.booking_date <= '2026-01-31')).toBe(true);

    const paid = bookings.listBookings({ payment_status: 'paid' });
    expect(paid.items.every((b) => b.payment_status === 'paid')).toBe(true);
  });

  it('paginates', () => {
    const p1 = bookings.listBookings({ page: 1, page_size: 3 });
    expect(p1.items.length).toBeLessThanOrEqual(3);
    expect(p1.page_size).toBe(3);
    expect(p1.total).toBeGreaterThanOrEqual(p1.items.length);
  });

  it('soft-deletes and restores bookings', () => {
    const b = bookings.createBooking(baseBooking({ party_name: 'Archivable' }));
    bookings.archiveBooking(b.id);
    const listed = bookings.listBookings({ search: 'Archivable' });
    expect(listed.total).toBe(0);
    const withArchived = bookings.listBookings({ search: 'Archivable', includeArchived: true });
    expect(withArchived.total).toBe(1);
    bookings.restoreBooking(b.id);
    expect(bookings.listBookings({ search: 'Archivable' }).total).toBe(1);
    bookings.archiveBooking(b.id); // clean up
  });
});

describe('parties, trucks, drivers', () => {
  it('creates, finds and rejects duplicates', () => {
    const p = parties.createParty({ name: 'Reliance Corp', mobile: '9811122233', address: 'Delhi' });
    expect(p.id).toBeGreaterThan(0);
    expect(() => parties.createParty({ name: 'Reliance Corp' })).toThrow('already exists');

    const t = trucks.createTruck({ number: 'dl01ab1234', owner_name: 'Ram', owner_mobile: '9822233344' });
    expect(t.number).toBe('DL01AB1234'); // normalised to uppercase
    expect(() => trucks.createTruck({ number: 'DL01AB1234' })).toThrow('already exists');

    const d = drivers.createDriver({ name: 'Shyam', mobile: '9833344455', truck_id: t.id });
    expect(d.truck_id).toBe(t.id);
  });

  it('archives and restores', () => {
    const p = parties.createParty({ name: 'Temp Party' });
    parties.archiveParty(p.id);
    expect(parties.listParties().some((x) => x.id === p.id)).toBe(false);
    parties.restoreParty(p.id);
    expect(parties.listParties().some((x) => x.id === p.id)).toBe(true);
  });

  it('returns party history with totals', () => {
    const p = parties.createParty({ name: 'History Party' });
    bookings.createBooking(
      baseBooking({ party_id: p.id, party_name: 'History Party', freight_paise: 77700, commission_paise: 3300 })
    );
    const h = parties.partyHistory(p.id);
    expect(h.bookings.length).toBe(1);
    expect(h.total_freight_paise).toBe(77700);
    expect(h.total_commission_paise).toBe(3300);
  });
});

describe('dashboard & reports', () => {
  it('dashboard stats come from real rows', () => {
    const s = dashboard.dashboardStats();
    expect(s.total_bookings).toBeGreaterThan(0);
    expect(s.total_freight_paise).toBeGreaterThan(0);
    expect(s.recent_bookings.length).toBeGreaterThan(0);
    expect(Array.isArray(s.monthly_bookings)).toBe(true);
  });

  it('party-wise report totals match the database', () => {
    const r = reports.runReport({ type: 'party_wise', from: '2000-01-01', to: '2099-12-31' });
    expect(r.rows.length).toBeGreaterThan(0);
    const sum = r.rows.reduce((acc, row) => acc + (row.freight as number), 0);
    expect(sum).toBe(r.totals.freight);
  });

  it('payments report lists recorded payments', () => {
    const r = reports.runReport({ type: 'payments', from: '2000-01-01', to: '2099-12-31' });
    expect(r.rows.length).toBeGreaterThan(0);
    expect(r.totals.amount).toBeGreaterThan(0);
  });

  it('rejects invalid date ranges', () => {
    expect(() => reports.runReport({ type: 'daily_bookings', from: '2026-02-01', to: '2026-01-01' })).toThrow(
      'From date'
    );
    expect(() => reports.runReport({ type: 'daily_bookings', from: '', to: '' })).toThrow('Date range');
  });
});

describe('backup & restore', () => {
  it('creates a valid backup file', () => {
    const res = backup.backupNow();
    expect(res.ok).toBe(true);
    expect(fs.existsSync(res.path!)).toBe(true);
    const v = backup.validateBackup(res.path!);
    expect(v.ok).toBe(true);
    expect(v.message).toContain('Valid backup');
  });

  it('lists backups newest first', () => {
    const list = backup.listBackups();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0].name).toContain('transport-backup-');
  });

  it('rejects files that are not application databases', () => {
    const bogus = path.join(tmpDir, 'not-a-backup.db');
    fs.writeFileSync(bogus, 'this is not sqlite');
    const v = backup.validateBackup(bogus);
    expect(v.ok).toBe(false);
    fs.rmSync(bogus, { force: true });
  });

  it('restores the database from a backup (roundtrip)', () => {
    // 1. snapshot
    const snap = backup.backupNow();
    expect(snap.ok).toBe(true);
    const countBefore = (getDb().prepare('SELECT COUNT(*) AS c FROM bookings').get() as { c: number }).c;

    // 2. change data after the snapshot
    bookings.createBooking(baseBooking({ party_name: 'After Snapshot' }));
    const countAfter = (getDb().prepare('SELECT COUNT(*) AS c FROM bookings').get() as { c: number }).c;
    expect(countAfter).toBe(countBefore + 1);

    // 3. restore the snapshot
    const res = backup.restoreBackup(snap.path!);
    expect(res.ok).toBe(true);
    expect(res.message).toContain('Safety backup');

    // 4. data matches the snapshot again
    const countRestored = (getDb().prepare('SELECT COUNT(*) AS c FROM bookings').get() as { c: number }).c;
    expect(countRestored).toBe(countBefore);
    expect(bookings.listBookings({ search: 'After Snapshot' }).total).toBe(0);

    // 5. database still usable after restore
    const b = bookings.createBooking(baseBooking({ party_name: 'Post Restore' }));
    expect(b.id).toBeGreaterThan(0);
    expect(getDbPath()).toContain('test.db');
  });
});
