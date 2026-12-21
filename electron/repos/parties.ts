import { getDb } from '../db/connection';
import type { Party, PartyHistory, PartyInput } from '../../src/shared/types';
import { logAudit } from './audit';

export function listParties(opts: { search?: string; includeArchived?: boolean } = {}): Party[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (!opts.includeArchived) clauses.push('archived = 0');
  if (opts.search) {
    clauses.push('(name LIKE ? OR mobile LIKE ? OR address LIKE ?)');
    const like = `%${opts.search}%`;
    params.push(like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db
    .prepare(`SELECT * FROM parties ${where} ORDER BY name COLLATE NOCASE`)
    .all(...params) as Party[];
}

export function getParty(id: number): Party | null {
  return (getDb().prepare('SELECT * FROM parties WHERE id = ?').get(id) as Party) ?? null;
}

export function createParty(input: PartyInput): Party {
  const db = getDb();
  const name = input.name.trim();
  if (!name) throw new Error('Party name is required');
  const existing = db
    .prepare('SELECT id FROM parties WHERE name = ? COLLATE NOCASE AND archived = 0')
    .get(name) as { id: number } | undefined;
  if (existing) throw new Error(`A party named "${name}" already exists`);
  const info = db
    .prepare('INSERT INTO parties (name, mobile, address) VALUES (?, ?, ?)')
    .run(name, input.mobile?.trim() ?? '', input.address?.trim() ?? '');
  const id = Number(info.lastInsertRowid);
  logAudit('create', 'party', id, name);
  return getParty(id)!;
}

export function updateParty(id: number, input: PartyInput): Party {
  const db = getDb();
  const name = input.name.trim();
  if (!name) throw new Error('Party name is required');
  const dup = db
    .prepare('SELECT id FROM parties WHERE name = ? COLLATE NOCASE AND archived = 0 AND id != ?')
    .get(name, id) as { id: number } | undefined;
  if (dup) throw new Error(`A party named "${name}" already exists`);
  db.prepare('UPDATE parties SET name = ?, mobile = ?, address = ? WHERE id = ?').run(
    name,
    input.mobile?.trim() ?? '',
    input.address?.trim() ?? '',
    id
  );
  logAudit('update', 'party', id, name);
  return getParty(id)!;
}

export function archiveParty(id: number): void {
  getDb().prepare('UPDATE parties SET archived = 1 WHERE id = ?').run(id);
  logAudit('archive', 'party', id);
}

export function restoreParty(id: number): void {
  getDb().prepare('UPDATE parties SET archived = 0 WHERE id = ?').run(id);
  logAudit('restore', 'party', id);
}

export function partyHistory(id: number): PartyHistory {
  const db = getDb();
  const party = getParty(id);
  if (!party) throw new Error('Party not found');
  const bookings = db
    .prepare('SELECT * FROM bookings WHERE party_id = ? AND archived = 0 ORDER BY booking_date DESC, id DESC')
    .all(id) as PartyHistory['bookings'];
  const totals = db
    .prepare(
      `SELECT COALESCE(SUM(freight_paise),0) AS freight,
              COALESCE(SUM(commission_paise),0) AS commission,
              COALESCE(SUM(balance_paise),0) AS outstanding
       FROM bookings WHERE party_id = ? AND archived = 0`
    )
    .get(id) as { freight: number; commission: number; outstanding: number };
  return {
    party,
    bookings,
    total_freight_paise: totals.freight,
    total_commission_paise: totals.commission,
    outstanding_paise: totals.outstanding,
  };
}
