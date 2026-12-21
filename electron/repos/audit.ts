import { getDb } from '../db/connection';
import type { AuditLog } from '../../src/shared/types';

export function logAudit(action: string, entity: string, entityId: string | number, details = ''): void {
  try {
    getDb()
      .prepare('INSERT INTO audit_logs (action, entity, entity_id, details) VALUES (?, ?, ?, ?)')
      .run(action, entity, String(entityId), details.slice(0, 1000));
  } catch {
    /* audit must never break the main flow */
  }
}

export function listAudit(limit = 100): AuditLog[] {
  return getDb()
    .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
    .all(limit) as AuditLog[];
}
