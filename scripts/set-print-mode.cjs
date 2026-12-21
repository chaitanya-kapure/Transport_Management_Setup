// Usage: cross-env ELECTRON_RUN_AS_NODE=1 electron scripts/set-print-mode.cjs overlay|full [dx] [dy] [scale]
const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(process.env.APPDATA, 'Transport Management', 'transport.db'));
const up = db.prepare(
  'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
);
const mode = process.argv[2] || 'full';
up.run('print_mode', mode === 'overlay' ? 'overlay' : 'full');
if (process.argv[3] !== undefined) up.run('overlay_offset_x_mm', process.argv[3]);
if (process.argv[4] !== undefined) up.run('overlay_offset_y_mm', process.argv[4]);
if (process.argv[5] !== undefined) up.run('overlay_scale_pct', process.argv[5]);
db.close();
console.log('print_mode=' + mode);
