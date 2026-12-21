import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { closeDatabase, getDb, getDbPath, openDatabase } from '../db/connection';
import { getSettings } from '../repos/settings';
import { logAudit } from '../repos/audit';
import type { BackupFile, BackupResult, ValidateResult } from '../../src/shared/types';

let userDataDir = '';

export function initBackupService(userData: string): void {
  userDataDir = userData;
}

export function backupDir(): string {
  const configured = getSettings().backup_dir;
  if (configured && configured.trim()) return configured.trim();
  return path.join(userDataDir, 'backups');
}

function stamp(): string {
  const d = new Date();
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}${p(d.getMilliseconds(), 3)}`;
}

function checkpoint(): void {
  try {
    getDb().pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    /* best effort */
  }
}

/** Create a timestamped copy of the live database. */
export function backupNow(destDir?: string): BackupResult {
  try {
    const src = getDbPath();
    if (!src || !fs.existsSync(src)) return { ok: false, message: 'Database file not found' };
    const dir = destDir || backupDir();
    fs.mkdirSync(dir, { recursive: true });
    checkpoint();
    const target = path.join(dir, `transport-backup-${stamp()}.db`);
    if (fs.existsSync(target)) fs.rmSync(target);
    fs.copyFileSync(src, target);
    fs.rmSync(target + '-wal', { force: true });
    fs.rmSync(target + '-shm', { force: true });
    pruneOldBackups(dir);
    logAudit('backup', 'database', target, path.basename(target));
    return { ok: true, path: target, message: `Backup created: ${path.basename(target)}` };
  } catch (err) {
    return { ok: false, message: `Backup failed: ${(err as Error).message}` };
  }
}

function pruneOldBackups(dir: string): void {
  const keep = getSettings().backup_keep;
  if (!keep || keep <= 0) return;
  try {
    const files = listBackupsIn(dir);
    if (files.length <= keep) return;
    for (const f of files.slice(0, files.length - keep)) {
      fs.rmSync(f.path, { force: true });
    }
  } catch {
    /* pruning is best effort */
  }
}

function listBackupsIn(dir: string): BackupFile[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.db'))
    .map((f) => {
      const p = path.join(dir, f);
      const st = fs.statSync(p);
      return { name: f, path: p, size_bytes: st.size, modified_at: st.mtime.toISOString() };
    })
    .sort((a, b) => (a.modified_at < b.modified_at ? 1 : -1));
}

export function listBackups(): BackupFile[] {
  return listBackupsIn(backupDir());
}

/** Open a backup read-only and verify it looks like a valid application database. */
export function validateBackup(filePath: string): ValidateResult {
  if (!fs.existsSync(filePath)) return { ok: false, message: 'Backup file not found' };
  let test: Database.Database | null = null;
  try {
    test = new Database(filePath, { readonly: true, fileMustExist: true });
    const tables = test
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as { name: string }[];
    const names = new Set(tables.map((t) => t.name));
    for (const required of ['bookings', 'settings', 'payments']) {
      if (!names.has(required)) {
        return { ok: false, message: `Not a valid backup (missing table: ${required})` };
      }
    }
    const integrity = test.pragma('integrity_check', { simple: true });
    if (integrity !== 'ok') return { ok: false, message: `Integrity check failed: ${integrity}` };
    const count = (test.prepare('SELECT COUNT(*) AS c FROM bookings').get() as { c: number }).c;
    return { ok: true, message: `Valid backup (${count} bookings)` };
  } catch (err) {
    return { ok: false, message: `Invalid backup file: ${(err as Error).message}` };
  } finally {
    try {
      test?.close();
    } catch {
      /* ignore */
    }
  }
}

/**
 * Restore the database from a backup file.
 * Always creates a safety backup of the current database first.
 */
export function restoreBackup(filePath: string): BackupResult {
  const check = validateBackup(filePath);
  if (!check.ok) return { ok: false, message: check.message };
  const current = getDbPath();
  try {
    // Safety backup of the data we are about to replace
    const safety = backupNow();
    if (!safety.ok) return { ok: false, message: `Safety backup failed: ${safety.message}` };

    closeDatabase();
    // Remove WAL sidecars of the live DB so the restored file is authoritative
    fs.rmSync(current + '-wal', { force: true });
    fs.rmSync(current + '-shm', { force: true });
    fs.copyFileSync(filePath, current);
    openDatabase(current);
    logAudit('restore', 'database', filePath, path.basename(filePath));
    return {
      ok: true,
      message: `Database restored from ${path.basename(filePath)}. Safety backup kept: ${path.basename(safety.path!)}`,
    };
  } catch (err) {
    // Make sure we always end up with a working database
    try {
      if (!getDbPath() && current) openDatabase(current);
    } catch {
      /* ignore */
    }
    return { ok: false, message: `Restore failed: ${(err as Error).message}` };
  }
}

/** Daily automatic backup, called once on application start. */
export function autoBackupIfDue(): BackupResult | null {
  try {
    const s = getSettings();
    if (!s.auto_backup_daily) return null;
    const dir = backupDir();
    const todayStr = new Date().toISOString().slice(0, 10);
    const due = !listBackupsIn(dir).some((b) => b.name.includes(todayStr));
    if (!due) return null;
    return backupNow();
  } catch {
    return null;
  }
}

/** Backup on exit if enabled. Synchronous on purpose (app is closing). */
export function backupOnExitIfEnabled(): void {
  try {
    if (userDataDir && getSettings().backup_on_exit) {
      checkpoint();
      const src = getDbPath();
      const dir = backupDir();
      fs.mkdirSync(dir, { recursive: true });
      const target = path.join(dir, `transport-backup-${stamp()}.db`);
      if (fs.existsSync(src)) fs.copyFileSync(src, target);
      fs.rmSync(target + '-wal', { force: true });
      fs.rmSync(target + '-shm', { force: true });
      pruneOldBackups(dir);
    }
  } catch {
    /* never block exit */
  }
}
