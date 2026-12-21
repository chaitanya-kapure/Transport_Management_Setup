import { getDb } from '../db/connection';
import type { Truck, TruckHistory, TruckInput } from '../../src/shared/types';
import { logAudit } from './audit';

export function listTrucks(opts: { search?: string; includeArchived?: boolean } = {}): Truck[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (!opts.includeArchived) clauses.push('archived = 0');
  if (opts.search) {
    clauses.push('(number LIKE ? OR owner_name LIKE ? OR owner_mobile LIKE ?)');
    const like = `%${opts.search}%`;
    params.push(like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db
    .prepare(`SELECT * FROM trucks ${where} ORDER BY number COLLATE NOCASE`)
    .all(...params) as Truck[];
}

export function getTruck(id: number): Truck | null {
  return (getDb().prepare('SELECT * FROM trucks WHERE id = ?').get(id) as Truck) ?? null;
}

export function createTruck(input: TruckInput): Truck {
  const db = getDb();
  const number = input.number.trim().toUpperCase();
  if (!number) throw new Error('Truck registration number is required');
  const existing = db.prepare('SELECT id FROM trucks WHERE number = ?').get(number) as { id: number } | undefined;
  if (existing) throw new Error(`Truck ${number} already exists`);
  const info = db
    .prepare('INSERT INTO trucks (number, owner_name, owner_mobile) VALUES (?, ?, ?)')
    .run(number, input.owner_name?.trim() ?? '', input.owner_mobile?.trim() ?? '');
  const id = Number(info.lastInsertRowid);
  logAudit('create', 'truck', id, number);
  return getTruck(id)!;
}

export function updateTruck(id: number, input: TruckInput): Truck {
  const db = getDb();
  const number = input.number.trim().toUpperCase();
  if (!number) throw new Error('Truck registration number is required');
  const dup = db.prepare('SELECT id FROM trucks WHERE number = ? AND id != ?').get(number, id) as
    | { id: number }
    | undefined;
  if (dup) throw new Error(`Truck ${number} already exists`);
  db.prepare('UPDATE trucks SET number = ?, owner_name = ?, owner_mobile = ? WHERE id = ?').run(
    number,
    input.owner_name?.trim() ?? '',
    input.owner_mobile?.trim() ?? '',
    id
  );
  logAudit('update', 'truck', id, number);
  return getTruck(id)!;
}

export function archiveTruck(id: number): void {
  getDb().prepare('UPDATE trucks SET archived = 1 WHERE id = ?').run(id);
  logAudit('archive', 'truck', id);
}

export function restoreTruck(id: number): void {
  getDb().prepare('UPDATE trucks SET archived = 0 WHERE id = ?').run(id);
  logAudit('restore', 'truck', id);
}

export function truckHistory(id: number): TruckHistory {
  const db = getDb();
  const truck = getTruck(id);
  if (!truck) throw new Error('Truck not found');
  const bookings = db
    .prepare('SELECT * FROM bookings WHERE truck_id = ? AND archived = 0 ORDER BY booking_date DESC, id DESC')
    .all(id) as TruckHistory['bookings'];
  const totals = db
    .prepare(
      `SELECT COALESCE(SUM(freight_paise),0) AS freight,
              COALESCE(SUM(balance_paise),0) AS outstanding
       FROM bookings WHERE truck_id = ? AND archived = 0`
    )
    .get(id) as { freight: number; outstanding: number };
  return { truck, bookings, total_freight_paise: totals.freight, outstanding_paise: totals.outstanding };
}
