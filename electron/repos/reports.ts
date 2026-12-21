import { getDb } from '../db/connection';
import type { ReportQuery, ReportResult, ReportRow } from '../../src/shared/types';

const TITLES: Record<ReportQuery['type'], string> = {
  daily_bookings: 'Daily Bookings Report',
  weekly_bookings: 'Weekly Bookings Report',
  monthly_bookings: 'Monthly Bookings Report',
  yearly_bookings: 'Yearly Bookings Report',
  commission: 'Commission Report',
  freight: 'Freight Report',
  payments: 'Payment Collection Report',
  pending: 'Pending Payments Report',
  party_wise: 'Party-wise Report',
  truck_wise: 'Truck-wise Report',
};

function groupCol(type: ReportQuery['type']): string {
  switch (type) {
    case 'daily_bookings':
      return 'booking_date';
    case 'weekly_bookings':
      return "strftime('%Y-W%W', booking_date)";
    case 'monthly_bookings':
      return "substr(booking_date, 1, 7)";
    case 'yearly_bookings':
      return "substr(booking_date, 1, 4)";
    default:
      return 'booking_date';
  }
}

export function runReport(query: ReportQuery): ReportResult {
  const db = getDb();
  const { type, from, to } = query;
  if (!from || !to) throw new Error('Date range is required');
  if (from > to) throw new Error('From date must be before To date');

  const active = 'archived = 0';

  switch (type) {
    case 'daily_bookings':
    case 'weekly_bookings':
    case 'monthly_bookings':
    case 'yearly_bookings': {
      const g = groupCol(type);
      const rows = db
        .prepare(
          `SELECT ${g} AS period,
                  COUNT(*) AS bookings,
                  COALESCE(SUM(freight_paise),0) AS freight,
                  COALESCE(SUM(commission_paise),0) AS commission,
                  COALESCE(SUM(paid_paise),0) AS collected,
                  COALESCE(SUM(balance_paise),0) AS outstanding
           FROM bookings WHERE ${active} AND booking_date BETWEEN ? AND ?
           GROUP BY period ORDER BY period DESC`
        )
        .all(from, to) as ReportRow[];
      return {
        type,
        from,
        to,
        title: TITLES[type],
        columns: [
          { key: 'period', label: 'Period' },
          { key: 'bookings', label: 'Bookings', align: 'right' },
          { key: 'freight', label: 'Freight', align: 'right' },
          { key: 'commission', label: 'Commission', align: 'right' },
          { key: 'collected', label: 'Collected', align: 'right' },
          { key: 'outstanding', label: 'Outstanding', align: 'right' },
        ],
        rows,
        totals: sumColumns(rows, ['bookings', 'freight', 'commission', 'collected', 'outstanding']),
      };
    }
    case 'commission': {
      const rows = db
        .prepare(
          `SELECT receipt_no, booking_date AS date, party_name AS party,
                  truck_number AS truck, commission_paise AS commission
           FROM bookings WHERE ${active} AND booking_date BETWEEN ? AND ?
           ORDER BY booking_date DESC`
        )
        .all(from, to) as ReportRow[];
      return {
        type,
        from,
        to,
        title: TITLES[type],
        columns: [
          { key: 'receipt_no', label: 'Receipt No' },
          { key: 'date', label: 'Date' },
          { key: 'party', label: 'Party' },
          { key: 'truck', label: 'Truck' },
          { key: 'commission', label: 'Commission', align: 'right' },
        ],
        rows,
        totals: sumColumns(rows, ['commission']),
      };
    }
    case 'freight': {
      const rows = db
        .prepare(
          `SELECT receipt_no, booking_date AS date, party_name AS party,
                  truck_number AS truck, freight_paise AS freight,
                  other_charges_paise AS other_charges, total_payable_paise AS total
           FROM bookings WHERE ${active} AND booking_date BETWEEN ? AND ?
           ORDER BY booking_date DESC`
        )
        .all(from, to) as ReportRow[];
      return {
        type,
        from,
        to,
        title: TITLES[type],
        columns: [
          { key: 'receipt_no', label: 'Receipt No' },
          { key: 'date', label: 'Date' },
          { key: 'party', label: 'Party' },
          { key: 'truck', label: 'Truck' },
          { key: 'freight', label: 'Freight', align: 'right' },
          { key: 'other_charges', label: 'Other', align: 'right' },
          { key: 'total', label: 'Total', align: 'right' },
        ],
        rows,
        totals: sumColumns(rows, ['freight', 'other_charges', 'total']),
      };
    }
    case 'payments': {
      const rows = db
        .prepare(
          `SELECT p.paid_at AS date, p.method, b.receipt_no, b.party_name AS party,
                  p.amount_paise AS amount, p.remarks
           FROM payments p JOIN bookings b ON b.id = p.booking_id
           WHERE b.archived = 0 AND p.paid_at BETWEEN ? AND ?
           ORDER BY p.paid_at DESC, p.id DESC`
        )
        .all(from, to) as ReportRow[];
      return {
        type,
        from,
        to,
        title: TITLES[type],
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'receipt_no', label: 'Receipt No' },
          { key: 'party', label: 'Party' },
          { key: 'method', label: 'Method' },
          { key: 'amount', label: 'Amount', align: 'right' },
          { key: 'remarks', label: 'Remarks' },
        ],
        rows,
        totals: sumColumns(rows, ['amount']),
      };
    }
    case 'pending': {
      const rows = db
        .prepare(
          `SELECT receipt_no, booking_date AS date, party_name AS party,
                  party_mobile AS mobile, total_payable_paise AS total,
                  paid_paise AS paid, balance_paise AS balance
           FROM bookings
           WHERE ${active} AND balance_paise > 0 AND booking_date BETWEEN ? AND ?
           ORDER BY booking_date ASC`
        )
        .all(from, to) as ReportRow[];
      return {
        type,
        from,
        to,
        title: TITLES[type],
        columns: [
          { key: 'receipt_no', label: 'Receipt No' },
          { key: 'date', label: 'Date' },
          { key: 'party', label: 'Party' },
          { key: 'mobile', label: 'Mobile' },
          { key: 'total', label: 'Total', align: 'right' },
          { key: 'paid', label: 'Paid', align: 'right' },
          { key: 'balance', label: 'Balance', align: 'right' },
        ],
        rows,
        totals: sumColumns(rows, ['total', 'paid', 'balance']),
      };
    }
    case 'party_wise': {
      const rows = db
        .prepare(
          `SELECT party_name AS party, COUNT(*) AS bookings,
                  COALESCE(SUM(freight_paise),0) AS freight,
                  COALESCE(SUM(commission_paise),0) AS commission,
                  COALESCE(SUM(paid_paise),0) AS collected,
                  COALESCE(SUM(balance_paise),0) AS outstanding
           FROM bookings WHERE ${active} AND booking_date BETWEEN ? AND ?
           GROUP BY party_name ORDER BY freight DESC`
        )
        .all(from, to) as ReportRow[];
      return {
        type,
        from,
        to,
        title: TITLES[type],
        columns: [
          { key: 'party', label: 'Party' },
          { key: 'bookings', label: 'Bookings', align: 'right' },
          { key: 'freight', label: 'Freight', align: 'right' },
          { key: 'commission', label: 'Commission', align: 'right' },
          { key: 'collected', label: 'Collected', align: 'right' },
          { key: 'outstanding', label: 'Outstanding', align: 'right' },
        ],
        rows,
        totals: sumColumns(rows, ['bookings', 'freight', 'commission', 'collected', 'outstanding']),
      };
    }
    case 'truck_wise': {
      const rows = db
        .prepare(
          `SELECT truck_number AS truck, COUNT(*) AS bookings,
                  COALESCE(SUM(freight_paise),0) AS freight,
                  COALESCE(SUM(commission_paise),0) AS commission,
                  COALESCE(SUM(paid_paise),0) AS collected,
                  COALESCE(SUM(balance_paise),0) AS outstanding
           FROM bookings WHERE ${active} AND booking_date BETWEEN ? AND ?
           GROUP BY truck_number ORDER BY freight DESC`
        )
        .all(from, to) as ReportRow[];
      return {
        type,
        from,
        to,
        title: TITLES[type],
        columns: [
          { key: 'truck', label: 'Truck' },
          { key: 'bookings', label: 'Bookings', align: 'right' },
          { key: 'freight', label: 'Freight', align: 'right' },
          { key: 'commission', label: 'Commission', align: 'right' },
          { key: 'collected', label: 'Collected', align: 'right' },
          { key: 'outstanding', label: 'Outstanding', align: 'right' },
        ],
        rows,
        totals: sumColumns(rows, ['bookings', 'freight', 'commission', 'collected', 'outstanding']),
      };
    }
    default:
      throw new Error('Unknown report type');
  }
}

function sumColumns(rows: ReportRow[], keys: string[]): { [k: string]: number } {
  const out: { [k: string]: number } = {};
  for (const k of keys) {
    out[k] = rows.reduce((acc, r) => acc + (typeof r[k] === 'number' ? (r[k] as number) : 0), 0);
  }
  return out;
}
