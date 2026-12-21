import { getDb } from '../db/connection';
import type { Driver, DriverHistory, DriverInput } from '../../src/shared/types';
import { logAudit } from './audit';

export function listDrivers(opts: { search?: string; includeArchived?: boolean } = {}): Driver[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (!opts.includeArchived) clauses.push('d.archived = 0');
  if (opts.search) {
    clauses.push('(d.name LIKE ? OR d.mobile LIKE ? OR t.number LIKE ?)');
    const like = `%${opts.search}%`;
    params.push(like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT d.*, t.number AS truck_number
       FROM drivers d LEFT JOIN trucks t ON t.id = d.truck_id
       ${where} ORDER BY d.name COLLATE NOCASE`
    )
    .all(...params) as (Driver & { truck_number: string })[];
}

export function getDriver(id: number): Driver | null {
  return (getDb().prepare('SELECT * FROM drivers WHERE id = ?').get(id) as Driver) ?? null;
}

export function createDriver(input: DriverInput): Driver {
  const db = getDb();
  const name = input.name.trim();
  if (!name) throw new Error('Driver name is required');
  const info = db
    .prepare('INSERT INTO drivers (name, mobile, truck_id) VALUES (?, ?, ?)')
    .run(name, input.mobile?.trim() ?? '', input.truck_id ?? null);
  const id = Number(info.lastInsertRowid);
  logAudit('create', 'driver', id, name);
  return getDriver(id)!;
}

export function updateDriver(id: number, input: DriverInput): Driver {
  const db = getDb();
  const name = input.name.trim();
  if (!name) throw new Error('Driver name is required');
  db.prepare('UPDATE drivers SET name = ?, mobile = ?, truck_id = ? WHERE id = ?').run(
    name,
    input.mobile?.trim() ?? '',
    input.truck_id ?? null,
    id
  );
  logAudit('update', 'driver', id, name);
  return getDriver(id)!;
}

export function archiveDriver(id: number): void {
  getDb().prepare('UPDATE drivers SET archived = 1 WHERE id = ?').run(id);
  logAudit('archive', 'driver', id);
}

export function restoreDriver(id: number): void {
  getDb().prepare('UPDATE drivers SET archived = 0 WHERE id = ?').run(id);
  logAudit('restore', 'driver', id);
}

export function driverHistory(id: number): DriverHistory {
  const db = getDb();
  const driver = getDriver(id);
  if (!driver) throw new Error('Driver not found');
  const bookings = db
    .prepare('SELECT * FROM bookings WHERE driver_id = ? AND archived = 0 ORDER BY booking_date DESC, id DESC')
    .all(id) as DriverHistory['bookings'];
  const totals = db
    .prepare('SELECT COALESCE(SUM(freight_paise),0) AS freight FROM bookings WHERE driver_id = ? AND archived = 0')
    .get(id) as { freight: number };
  return { driver, bookings, total_freight_paise: totals.freight };
}
