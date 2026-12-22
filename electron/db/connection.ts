import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

export type DB = Database.Database;

let db: DB | null = null;
let dbPath = '';

export function getDb(): DB {
  if (!db) throw new Error('Database is not initialised');
  return db;
}

export function getDbPath(): string {
  return dbPath;
}

/** Open (creating if needed) the application database and run migrations. */
export function openDatabase(filePath: string): DB {
  if (db) return db;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  db = new Database(filePath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('synchronous = NORMAL');
  dbPath = filePath;
  migrate(db);
  return db;
}

/** Close the current connection (used by restore + tests). */
export function closeDatabase(): void {
  if (db) {
    try {
      db.pragma('wal_checkpoint(TRUNCATE)');
    } catch {
      /* ignore */
    }
    db.close();
  }
  db = null;
  dbPath = '';
}

export function setDatabaseForTests(database: DB, filePath: string): void {
  db = database;
  dbPath = filePath;
}

// ---------- Schema migrations ----------

const SCHEMA_VERSION = 1;

interface Migration {
  version: number;
  up: (d: DB) => void;
}

const migrations: Migration[] = [
  {
    version: 1,
    up: (d) => {
      d.exec(`
        CREATE TABLE IF NOT EXISTS parties (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          mobile TEXT NOT NULL DEFAULT '',
          address TEXT NOT NULL DEFAULT '',
          archived INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );
        CREATE INDEX IF NOT EXISTS idx_parties_name ON parties(name);

        CREATE TABLE IF NOT EXISTS trucks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          number TEXT NOT NULL,
          owner_name TEXT NOT NULL DEFAULT '',
          owner_mobile TEXT NOT NULL DEFAULT '',
          archived INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_trucks_number ON trucks(number);

        CREATE TABLE IF NOT EXISTS drivers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          mobile TEXT NOT NULL DEFAULT '',
          truck_id INTEGER REFERENCES trucks(id) ON DELETE SET NULL,
          archived INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );
        CREATE INDEX IF NOT EXISTS idx_drivers_name ON drivers(name);

        CREATE TABLE IF NOT EXISTS bookings (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          receipt_no TEXT NOT NULL UNIQUE,
          booking_date TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'booked',
          party_id INTEGER REFERENCES parties(id) ON DELETE SET NULL,
          party_name TEXT NOT NULL DEFAULT '',
          party_mobile TEXT NOT NULL DEFAULT '',
          party_address TEXT NOT NULL DEFAULT '',
          truck_id INTEGER REFERENCES trucks(id) ON DELETE SET NULL,
          truck_number TEXT NOT NULL DEFAULT '',
          truck_owner_name TEXT NOT NULL DEFAULT '',
          truck_owner_mobile TEXT NOT NULL DEFAULT '',
          driver_id INTEGER REFERENCES drivers(id) ON DELETE SET NULL,
          driver_name TEXT NOT NULL DEFAULT '',
          driver_mobile TEXT NOT NULL DEFAULT '',
          loading_location TEXT NOT NULL DEFAULT '',
          unloading_location TEXT NOT NULL DEFAULT '',
          goods_description TEXT NOT NULL DEFAULT '',
          quantity TEXT NOT NULL DEFAULT '',
          freight_paise INTEGER NOT NULL DEFAULT 0 CHECK (freight_paise >= 0),
          other_charges_paise INTEGER NOT NULL DEFAULT 0 CHECK (other_charges_paise >= 0),
          commission_paise INTEGER NOT NULL DEFAULT 0 CHECK (commission_paise >= 0),
          total_payable_paise INTEGER NOT NULL DEFAULT 0,
          paid_paise INTEGER NOT NULL DEFAULT 0,
          balance_paise INTEGER NOT NULL DEFAULT 0,
          payment_status TEXT NOT NULL DEFAULT 'pending',
          remarks TEXT NOT NULL DEFAULT '',
          archived INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );
        CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(booking_date);
        CREATE INDEX IF NOT EXISTS idx_bookings_party ON bookings(party_name);
        CREATE INDEX IF NOT EXISTS idx_bookings_truck ON bookings(truck_number);
        CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(payment_status);
        CREATE INDEX IF NOT EXISTS idx_bookings_archived ON bookings(archived);

        CREATE TABLE IF NOT EXISTS payments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
          paid_at TEXT NOT NULL,
          amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
          method TEXT NOT NULL DEFAULT 'Cash',
          remarks TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );
        CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id);
        CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(paid_at);

        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          action TEXT NOT NULL,
          entity TEXT NOT NULL,
          entity_id TEXT NOT NULL DEFAULT '',
          details TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );
        CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
      `);
    },
  },
  {
    // v2: fields printed on the client's original Maharashtra Haryana Transport Service ticket
    // (पाने वाले श्री, दाग, रेट, and the किराया box charges बीमा / मंडी खर्च / फोम पत्र).
    version: 2,
    up: (d) => {
      d.exec(`
        ALTER TABLE bookings ADD COLUMN receiver_name TEXT NOT NULL DEFAULT '';
        ALTER TABLE bookings ADD COLUMN goods_marks TEXT NOT NULL DEFAULT '';
        ALTER TABLE bookings ADD COLUMN rate_paise INTEGER NOT NULL DEFAULT 0 CHECK (rate_paise >= 0);
        ALTER TABLE bookings ADD COLUMN insurance_paise INTEGER NOT NULL DEFAULT 0 CHECK (insurance_paise >= 0);
        ALTER TABLE bookings ADD COLUMN mandi_charges_paise INTEGER NOT NULL DEFAULT 0 CHECK (mandi_charges_paise >= 0);
        ALTER TABLE bookings ADD COLUMN foam_charges_paise INTEGER NOT NULL DEFAULT 0 CHECK (foam_charges_paise >= 0);
      `);
    },
  },
  {
    // v3: the ticket's top-right serial boxes "L" and "W" are per-ticket values
    // (they were previously only a global settings string). Existing rows keep
    // working: the column defaults to '' and the UI falls back to the legacy
    // settings.lw_serial for W when the row is empty.
    version: 3,
    up: (d) => {
      d.exec(`
        ALTER TABLE bookings ADD COLUMN l_value TEXT NOT NULL DEFAULT '';
        ALTER TABLE bookings ADD COLUMN w_value TEXT NOT NULL DEFAULT '';
        CREATE INDEX IF NOT EXISTS idx_bookings_l ON bookings(l_value);
        CREATE INDEX IF NOT EXISTS idx_bookings_w ON bookings(w_value);
      `);
    },
  },
  {
    // v4: adopt the verified custom receipt paper size (254 x 190.5 mm, taken
    // from the source PDF's MediaBox) and zero print margins. Only values that
    // are still at the legacy untouched defaults are changed, so any paper size
    // the operator already chose on purpose is preserved.
    version: 4,
    up: (d) => {
      const ensure = d.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
      const setIf = d.prepare('UPDATE settings SET value = ? WHERE key = ? AND value = ?');
      const adopt: [string, string, string][] = [
        ['paper_width_mm', '254', '210'],
        ['paper_height_mm', '190.5', '148'],
        ['margin_top_mm', '0', '8'],
        ['margin_right_mm', '0', '8'],
        ['margin_bottom_mm', '0', '8'],
        ['margin_left_mm', '0', '8'],
      ];
      for (const [key, fresh, legacy] of adopt) {
        ensure.run(key, fresh);
        setIf.run(fresh, key, legacy);
      }
    },
  },
];

function migrate(d: DB): void {
  d.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime(\'now\',\'localtime\')))');
  const row = d.prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as { v: number | null };
  const current = row?.v ?? 0;
  for (const m of migrations) {
    if (m.version > current) {
      const tx = d.transaction(() => {
        m.up(d);
        d.prepare('INSERT INTO schema_migrations (version) VALUES (?)').run(m.version);
      });
      tx();
    }
  }
  void SCHEMA_VERSION;
}
