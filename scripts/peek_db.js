// Read-only peeker for the production database (never writes).
// Usage (with ELECTRON_RUN_AS_NODE=1 so better-sqlite3 matches the Electron ABI):
//   npx electron scripts/peek_db.js "<path to transport.db>"
const Database = require('better-sqlite3');

const file = process.argv[2];
if (!file) {
  console.error('usage: peek_db.js <db path>');
  process.exit(2);
}

const db = new Database(file, { readonly: true, fileMustExist: true });
try {
  const bookings = db
    .prepare('SELECT id, receipt_no, booking_date FROM bookings ORDER BY id DESC LIMIT 5')
    .all();
  const settings = db.prepare('SELECT key, value FROM settings').all();
  console.log(JSON.stringify({ bookings, settings }, null, 1));
} finally {
  db.close();
}
