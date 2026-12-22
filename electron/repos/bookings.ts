import { getDb } from '../db/connection';
import type { Booking, BookingInput, BookingQuery, Paged } from '../../src/shared/types';
import { logAudit } from './audit';
import { getSettings } from './settings';

function computePaymentStatus(total: number, paid: number): 'pending' | 'partial' | 'paid' {
  if (paid <= 0) return 'pending';
  if (paid >= total) return 'paid';
  return 'partial';
}

/** Recompute cached money columns for a booking from its payments (inside a transaction). */
export function recalcBookingMoney(bookingId: number): Booking {
  const db = getDb();
  const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) as Booking | undefined;
  if (!b) throw new Error('Booking not found');
  const paid = (
    db.prepare('SELECT COALESCE(SUM(amount_paise),0) AS s FROM payments WHERE booking_id = ?').get(bookingId) as {
      s: number;
    }
  ).s;
  const total =
    b.freight_paise + b.other_charges_paise + b.insurance_paise + b.mandi_charges_paise + b.foam_charges_paise;
  const balance = Math.max(total - paid, 0);
  const status = computePaymentStatus(total, paid);
  db.prepare(
    'UPDATE bookings SET total_payable_paise = ?, paid_paise = ?, balance_paise = ?, payment_status = ?, updated_at = datetime(\'now\',\'localtime\') WHERE id = ?'
  ).run(total, paid, balance, status, bookingId);
  return db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) as Booking;
}

/** Generate the next receipt number from settings (must be called inside a transaction). */
export function nextReceiptNoTx(): string {
  const s = getSettings();
  const no = `${s.receipt_prefix}${String(s.receipt_next).padStart(s.receipt_padding, '0')}`;
  return no;
}

/** Preview next receipt number without consuming it. */
export function previewReceiptNo(): string {
  return nextReceiptNoTx();
}

function consumeReceiptNoTx(): string {
  const s = getSettings();
  const db = getDb();
  // Guard against reuse: if a booking with this receipt_no already exists (e.g. after a
  // manual settings edit), keep incrementing until a free number is found.
  let n = s.receipt_next;
  let candidate = `${s.receipt_prefix}${String(n).padStart(s.receipt_padding, '0')}`;
  while (db.prepare('SELECT id FROM bookings WHERE receipt_no = ?').get(candidate)) {
    n += 1;
    candidate = `${s.receipt_prefix}${String(n).padStart(s.receipt_padding, '0')}`;
  }
  db.prepare('UPDATE settings SET value = ? WHERE key = ?').run(String(n + 1), 'receipt_next');
  return candidate;
}

function validateInput(input: BookingInput): void {
  if (!input.party_name || !input.party_name.trim()) throw new Error('Party name is required');
  if (!input.truck_number || !input.truck_number.trim()) throw new Error('Truck number is required');
  if (!input.booking_date || !/^\d{4}-\d{2}-\d{2}$/.test(input.booking_date)) {
    throw new Error('Valid booking date is required');
  }
  for (const key of [
    'freight_paise',
    'other_charges_paise',
    'commission_paise',
    'advance_paise',
    'insurance_paise',
    'mandi_charges_paise',
    'foam_charges_paise',
    'rate_paise',
  ] as const) {
    const v = input[key];
    if (v !== undefined && v !== null && (!Number.isInteger(v) || v < 0)) {
      throw new Error(`Invalid amount for ${key.replace('_paise', '')}`);
    }
  }
}

export function createBooking(input: BookingInput): Booking {
  validateInput(input);
  const db = getDb();
  const tx = db.transaction(() => {
    const receiptNo = consumeReceiptNoTx();
    const freight = input.freight_paise ?? 0;
    const other = input.other_charges_paise ?? 0;
    const insurance = input.insurance_paise ?? 0;
    const mandi = input.mandi_charges_paise ?? 0;
    const foam = input.foam_charges_paise ?? 0;
    const commission = input.commission_paise ?? 0;
    const advance = input.advance_paise ?? 0;
    const total = freight + other + insurance + mandi + foam;
    const balance = Math.max(total - advance, 0);
    const status = computePaymentStatus(total, advance);
    const info = db
      .prepare(
        `INSERT INTO bookings (
          receipt_no, booking_date, status,
          party_id, party_name, party_mobile, party_address,
          truck_id, truck_number, truck_owner_name, truck_owner_mobile,
          driver_id, driver_name, driver_mobile,
          loading_location, unloading_location, goods_description, quantity,
          receiver_name, goods_marks, rate_paise, l_value, w_value,
          freight_paise, insurance_paise, mandi_charges_paise, foam_charges_paise,
          other_charges_paise, commission_paise,
          total_payable_paise, paid_paise, balance_paise, payment_status, remarks
        ) VALUES (
          @receipt_no, @booking_date, @status,
          @party_id, @party_name, @party_mobile, @party_address,
          @truck_id, @truck_number, @truck_owner_name, @truck_owner_mobile,
          @driver_id, @driver_name, @driver_mobile,
          @loading_location, @unloading_location, @goods_description, @quantity,
          @receiver_name, @goods_marks, @rate_paise, @l_value, @w_value,
          @freight_paise, @insurance_paise, @mandi_charges_paise, @foam_charges_paise,
          @other_charges_paise, @commission_paise,
          @total_payable_paise, @paid_paise, @balance_paise, @payment_status, @remarks
        )`
      )
      .run({
        receipt_no: receiptNo,
        booking_date: input.booking_date,
        status: input.status ?? 'booked',
        party_id: input.party_id ?? null,
        party_name: input.party_name.trim(),
        party_mobile: input.party_mobile?.trim() ?? '',
        party_address: input.party_address?.trim() ?? '',
        truck_id: input.truck_id ?? null,
        truck_number: input.truck_number.trim().toUpperCase(),
        truck_owner_name: input.truck_owner_name?.trim() ?? '',
        truck_owner_mobile: input.truck_owner_mobile?.trim() ?? '',
        driver_id: input.driver_id ?? null,
        driver_name: input.driver_name?.trim() ?? '',
        driver_mobile: input.driver_mobile?.trim() ?? '',
        loading_location: input.loading_location?.trim() ?? '',
        unloading_location: input.unloading_location?.trim() ?? '',
        goods_description: input.goods_description?.trim() ?? '',
        quantity: input.quantity?.trim() ?? '',
        receiver_name: input.receiver_name?.trim() ?? '',
        goods_marks: input.goods_marks?.trim() ?? '',
        rate_paise: input.rate_paise ?? 0,
        l_value: input.l_value?.trim() ?? '',
        w_value: input.w_value?.trim() ?? '',
        freight_paise: freight,
        insurance_paise: insurance,
        mandi_charges_paise: mandi,
        foam_charges_paise: foam,
        other_charges_paise: other,
        commission_paise: commission,
        total_payable_paise: total,
        paid_paise: advance,
        balance_paise: balance,
        payment_status: status,
        remarks: input.remarks?.trim() ?? '',
      });
    const id = Number(info.lastInsertRowid);
    if (advance > 0) {
      db.prepare(
        'INSERT INTO payments (booking_id, paid_at, amount_paise, method, remarks) VALUES (?, ?, ?, ?, ?)'
      ).run(id, input.booking_date, advance, input.advance_method ?? 'Cash', 'Advance at booking');
    }
    logAudit('create', 'booking', id, receiptNo);
    return id;
  });
  const id = tx();
  return getBooking(id)!;
}

export function updateBooking(id: number, input: BookingInput): Booking {
  validateInput(input);
  const db = getDb();
  const existing = db.prepare('SELECT id FROM bookings WHERE id = ?').get(id) as { id: number } | undefined;
  if (!existing) throw new Error('Booking not found');
  const tx = db.transaction(() => {
    const freight = input.freight_paise ?? 0;
    const other = input.other_charges_paise ?? 0;
    const insurance = input.insurance_paise ?? 0;
    const mandi = input.mandi_charges_paise ?? 0;
    const foam = input.foam_charges_paise ?? 0;
    db.prepare(
      `UPDATE bookings SET
        booking_date = @booking_date,
        status = @status,
        party_id = @party_id, party_name = @party_name, party_mobile = @party_mobile, party_address = @party_address,
        truck_id = @truck_id, truck_number = @truck_number, truck_owner_name = @truck_owner_name, truck_owner_mobile = @truck_owner_mobile,
        driver_id = @driver_id, driver_name = @driver_name, driver_mobile = @driver_mobile,
        loading_location = @loading_location, unloading_location = @unloading_location,
        goods_description = @goods_description, quantity = @quantity,
        receiver_name = @receiver_name, goods_marks = @goods_marks, rate_paise = @rate_paise,
        l_value = @l_value, w_value = @w_value,
        freight_paise = @freight_paise, insurance_paise = @insurance_paise,
        mandi_charges_paise = @mandi_charges_paise, foam_charges_paise = @foam_charges_paise,
        other_charges_paise = @other_charges_paise, commission_paise = @commission_paise,
        remarks = @remarks,
        updated_at = datetime('now','localtime')
      WHERE id = @id`
    ).run({
      id,
      booking_date: input.booking_date,
      status: input.status ?? 'booked',
      party_id: input.party_id ?? null,
      party_name: input.party_name.trim(),
      party_mobile: input.party_mobile?.trim() ?? '',
      party_address: input.party_address?.trim() ?? '',
      truck_id: input.truck_id ?? null,
      truck_number: input.truck_number.trim().toUpperCase(),
      truck_owner_name: input.truck_owner_name?.trim() ?? '',
      truck_owner_mobile: input.truck_owner_mobile?.trim() ?? '',
      driver_id: input.driver_id ?? null,
      driver_name: input.driver_name?.trim() ?? '',
      driver_mobile: input.driver_mobile?.trim() ?? '',
      loading_location: input.loading_location?.trim() ?? '',
      unloading_location: input.unloading_location?.trim() ?? '',
      goods_description: input.goods_description?.trim() ?? '',
      quantity: input.quantity?.trim() ?? '',
      receiver_name: input.receiver_name?.trim() ?? '',
      goods_marks: input.goods_marks?.trim() ?? '',
      rate_paise: input.rate_paise ?? 0,
      l_value: input.l_value?.trim() ?? '',
      w_value: input.w_value?.trim() ?? '',
      freight_paise: freight,
      insurance_paise: insurance,
      mandi_charges_paise: mandi,
      foam_charges_paise: foam,
      other_charges_paise: other,
      commission_paise: input.commission_paise ?? 0,
      remarks: input.remarks?.trim() ?? '',
    });
    recalcBookingMoney(id);
    logAudit('update', 'booking', id, input.party_name);
  });
  tx();
  return getBooking(id)!;
}

export function getBooking(id: number): Booking | null {
  return (getDb().prepare('SELECT * FROM bookings WHERE id = ?').get(id) as Booking) ?? null;
}

export function getBookingByReceipt(receiptNo: string): Booking | null {
  return (
    (getDb().prepare('SELECT * FROM bookings WHERE receipt_no = ?').get(receiptNo) as Booking) ?? null
  );
}

export function archiveBooking(id: number): void {
  getDb()
    .prepare("UPDATE bookings SET archived = 1, updated_at = datetime('now','localtime') WHERE id = ?")
    .run(id);
  logAudit('archive', 'booking', id);
}

export function restoreBooking(id: number): void {
  getDb()
    .prepare("UPDATE bookings SET archived = 0, updated_at = datetime('now','localtime') WHERE id = ?")
    .run(id);
  logAudit('restore', 'booking', id);
}

export function listBookings(query: BookingQuery = {}): Paged<Booking> {
  const db = getDb();
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (!query.includeArchived) clauses.push('archived = 0');
  if (query.search) {
    clauses.push(
      '(receipt_no LIKE ? OR party_name LIKE ? OR truck_number LIKE ? OR driver_name LIKE ? OR loading_location LIKE ? OR unloading_location LIKE ?)'
    );
    const like = `%${query.search}%`;
    params.push(like, like, like, like, like, like);
  }
  if (query.from) {
    clauses.push('booking_date >= ?');
    params.push(query.from);
  }
  if (query.to) {
    clauses.push('booking_date <= ?');
    params.push(query.to);
  }
  if (query.truck) {
    clauses.push('truck_number LIKE ?');
    params.push(`${query.truck.trim().toUpperCase()}%`);
  }
  if (query.receipt_no) {
    clauses.push('receipt_no LIKE ?');
    params.push(`${query.receipt_no.trim()}%`);
  }
  if (query.l) {
    // Empty-string rows must still be findable when the operator searches for "".
    clauses.push('l_value LIKE ?');
    params.push(`${query.l.trim()}%`);
  }
  if (query.w) {
    clauses.push('w_value LIKE ?');
    params.push(`${query.w.trim()}%`);
  }
  if (query.payment_status) {
    clauses.push('payment_status = ?');
    params.push(query.payment_status);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const sortable = new Set([
    'booking_date',
    'receipt_no',
    'party_name',
    'freight_paise',
    'commission_paise',
    'balance_paise',
  ]);
  const sortCol = sortable.has(query.sort_by ?? '') ? query.sort_by! : 'booking_date';
  const sortDir = query.sort_dir === 'asc' ? 'ASC' : 'DESC';

  const pageSize = Math.min(Math.max(query.page_size ?? 25, 1), 500);
  const page = Math.max(query.page ?? 1, 1);
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM bookings ${where}`).get(...params) as { c: number }
  ).c;
  const items = db
    .prepare(
      `SELECT * FROM bookings ${where} ORDER BY ${sortCol} ${sortDir}, id ${sortDir} LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, (page - 1) * pageSize) as Booking[];

  return { items, total, page, page_size: pageSize };
}
