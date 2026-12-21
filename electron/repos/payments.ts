import { getDb } from '../db/connection';
import type { Booking, Payment, PaymentInput, PaymentMethod } from '../../src/shared/types';
import { logAudit } from './audit';
import { recalcBookingMoney } from './bookings';

const METHODS: PaymentMethod[] = ['Cash', 'UPI', 'Bank Transfer', 'Other'];

export function paymentsForBooking(bookingId: number): Payment[] {
  return getDb()
    .prepare('SELECT * FROM payments WHERE booking_id = ? ORDER BY paid_at DESC, id DESC')
    .all(bookingId) as Payment[];
}

export function createPayment(input: PaymentInput): { payment: Payment; booking: Booking } {
  const db = getDb();
  if (!input.booking_id) throw new Error('Booking is required');
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(input.booking_id) as
    | Booking
    | undefined;
  if (!booking) throw new Error('Booking not found');
  if (booking.archived) throw new Error('Cannot add payment to an archived booking');
  if (!Number.isInteger(input.amount_paise) || input.amount_paise <= 0) {
    throw new Error('Payment amount must be greater than zero');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.paid_at)) throw new Error('Valid payment date is required');
  const method = METHODS.includes(input.method) ? input.method : 'Cash';

  const tx = db.transaction(() => {
    const outstanding = booking.balance_paise;
    if (input.amount_paise > outstanding) {
      throw new Error(
        `Payment exceeds outstanding balance (₹${(outstanding / 100).toFixed(2)}). ` +
          'Use an adjustment remark if this is intentional.'
      );
    }
    const info = db
      .prepare('INSERT INTO payments (booking_id, paid_at, amount_paise, method, remarks) VALUES (?, ?, ?, ?, ?)')
      .run(input.booking_id, input.paid_at, input.amount_paise, method, input.remarks?.trim() ?? '');
    const payment = db
      .prepare('SELECT * FROM payments WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as Payment;
    logAudit('create', 'payment', payment.id, `booking ${booking.receipt_no}`);
    return payment;
  });
  const payment = tx();
  const updated = recalcBookingMoney(input.booking_id);
  return { payment, booking: updated };
}

export function removePayment(id: number): Booking {
  const db = getDb();
  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(id) as Payment | undefined;
  if (!payment) throw new Error('Payment not found');
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM payments WHERE id = ?').run(id);
    logAudit('delete', 'payment', id, `booking ${payment.booking_id}`);
  });
  tx();
  return recalcBookingMoney(payment.booking_id);
}

export function pendingBookings(): Booking[] {
  return getDb()
    .prepare(
      `SELECT * FROM bookings
       WHERE archived = 0 AND balance_paise > 0
       ORDER BY booking_date ASC, id ASC`
    )
    .all() as Booking[];
}
