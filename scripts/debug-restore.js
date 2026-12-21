// Debug: backup -> modify -> restore roundtrip
const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-dbg-'));
const dbPath = path.join(tmp, 'test.db');

function open() {
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec('CREATE TABLE IF NOT EXISTS t (id INTEGER PRIMARY KEY, v TEXT)');
  return db;
}

let db = open();
db.prepare('INSERT INTO t (v) VALUES (?)').run('before-1');
db.prepare('INSERT INTO t (v) VALUES (?)').run('before-2');
console.log('count before snapshot:', db.prepare('SELECT COUNT(*) c FROM t').get().c);

// snapshot (like backupNow)
db.pragma('wal_checkpoint(TRUNCATE)');
const snap = path.join(tmp, 'snap.db');
fs.copyFileSync(dbPath, snap);
fs.rmSync(snap + '-wal', { force: true });
fs.rmSync(snap + '-shm', { force: true });
console.log('wal exists after snapshot:', fs.existsSync(dbPath + '-wal'));

// change
db.prepare('INSERT INTO t (v) VALUES (?)').run('after');
console.log('count after change:', db.prepare('SELECT COUNT(*) c FROM t').get().c);

// restore (like restoreBackup)
try { db.pragma('wal_checkpoint(TRUNCATE)'); } catch (e) {}
db.close();
fs.rmSync(dbPath + '-wal', { force: true });
fs.rmSync(dbPath + '-shm', { force: true });
fs.copyFileSync(snap, dbPath);
db = open();
console.log('count after restore:', db.prepare('SELECT COUNT(*) c FROM t').get().c);
console.log('rows:', JSON.stringify(db.prepare('SELECT v FROM t').all()));
db.close();
fs.rmSync(tmp, { recursive: true, force: true });
