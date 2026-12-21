import { getDb } from '../db/connection';
import type { Booking, DashboardStats, Payment } from '../../src/shared/types';

type RecentPayment = Payment & { party_name: string; receipt_no: string };

export function dashboardStats(): DashboardStats {
  const db = getDb();
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const monthStr = todayStr.slice(0, 7);

  const totals = db
    .prepare(
      `SELECT
        COUNT(*) AS total_bookings,
        COALESCE(SUM(CASE WHEN booking_date = ? THEN 1 ELSE 0 END),0) AS today_bookings,
        COALESCE(SUM(CASE WHEN booking_date LIKE ? THEN 1 ELSE 0 END),0) AS month_bookings,
        COALESCE(SUM(freight_paise),0) AS total_freight,
        COALESCE(SUM(commission_paise),0) AS total_commission,
        COALESCE(SUM(CASE WHEN archived = 0 THEN balance_paise ELSE 0 END),0) AS pending
       FROM bookings WHERE archived = 0`
    )
    .get(todayStr, `${monthStr}%`) as {
    total_bookings: number;
    today_bookings: number;
    month_bookings: number;
    total_freight: number;
    total_commission: number;
    pending: number;
  };

  const received = db
    .prepare(
      `SELECT COALESCE(SUM(p.amount_paise),0) AS s
       FROM payments p JOIN bookings b ON b.id = p.booking_id
       WHERE b.archived = 0`
    )
    .get() as { s: number };

  const recent_bookings = db
    .prepare('SELECT * FROM bookings WHERE archived = 0 ORDER BY id DESC LIMIT 8')
    .all() as Booking[];

  const recent_payments = db
    .prepare(
      `SELECT p.*, b.party_name, b.receipt_no
       FROM payments p JOIN bookings b ON b.id = p.booking_id
       WHERE b.archived = 0
       ORDER BY p.id DESC LIMIT 8`
    )
    .all() as RecentPayment[];

  const monthly_bookings = db
    .prepare(
      `SELECT substr(booking_date,1,7) AS month,
              COUNT(*) AS count,
              COALESCE(SUM(freight_paise),0) AS freight_paise,
              COALESCE(SUM(commission_paise),0) AS commission_paise
       FROM bookings WHERE archived = 0
       GROUP BY month ORDER BY month DESC LIMIT 12`
    )
    .all() as { month: string; count: number; freight_paise: number; commission_paise: number }[];

  return {
    total_bookings: totals.total_bookings,
    today_bookings: totals.today_bookings,
    month_bookings: totals.month_bookings,
    total_freight_paise: totals.total_freight,
    total_commission_paise: totals.total_commission,
    pending_amount_paise: totals.pending,
    received_amount_paise: received.s,
    recent_bookings,
    recent_payments,
    monthly_bookings: monthly_bookings.reverse(),
  };
}
