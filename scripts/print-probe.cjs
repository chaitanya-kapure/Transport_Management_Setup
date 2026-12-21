// Probe receipt layout under print media + regenerate PDF, using the app's
// real IPC/DB stack (same as main.ts, minus the window chrome).
// Usage: npx electron scripts/print-probe.cjs "#/receipt/1" [out.pdf]
const { app, BrowserWindow } = require('electron');
const path = require('path');

const base = path.join(__dirname, '..', 'dist', 'electron', 'electron');

app.whenReady().then(async () => {
  // Running as `electron scripts/x.cjs` makes Electron use %APPDATA%\Electron —
  // point userData at the real app folder before anything touches it.
  app.setPath('userData', path.join(process.env.APPDATA, 'Transport Management'));
  const { openDatabase, getDbPath } = require(path.join(base, 'db', 'connection.js'));
  const backupSvc = require(path.join(base, 'services', 'backup.js'));
  const { registerIpc } = require(path.join(base, 'ipc.js'));
  const dbPath = path.join(app.getPath('userData'), 'transport.db');
  openDatabase(dbPath);
  backupSvc.initBackupService(app.getPath('userData'));
  registerIpc();
  process.stdout.write('DB_PATH ' + getDbPath() + '\n');
  try {
    const row = require(path.join(base, 'db', 'connection.js')).getDb().prepare('SELECT id, receipt_no FROM bookings').all();
    process.stdout.write('BOOKINGS ' + JSON.stringify(row) + '\n');
  } catch (e) {
    process.stdout.write('BOOKINGS_ERR ' + e.message + '\n');
  }

  const hash = process.argv[2] || '#/receipt/1';
  const pdfOut = process.argv[3] || '';
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    show: false,
    webPreferences: {
      preload: path.join(base, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });
  await win.loadFile(path.join(__dirname, '..', 'dist', 'renderer', 'index.html'), { hash });
  await new Promise((r) => setTimeout(r, 5000));

  const dbg = win.webContents.debugger;
  dbg.attach('1.3');
  const expr = `(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      return { cls: String(el.className).slice(0,60), y: Math.round(b.top), h: Math.round(b.height), display: cs.display, minH: cs.minHeight }; };
    return JSON.stringify({
      hasApi: typeof window.api,
      bodyText: (document.body.innerText || '').replace(/\\n/g, ' | ').slice(0, 400),
      innerH: window.innerHeight,
      docH: document.documentElement.scrollHeight,
      body: r(document.body),
      rootKids: [...(document.getElementById('root')||{children:[]}).children].map(r),
      outer: r(document.querySelector('.min-h-full')),
      toolbar: r(document.querySelector('.no-print')),
      content: r(document.querySelector('.min-h-full > div:last-child')),
      paper: r(document.querySelector('.receipt-paper')),
      inner: r(document.querySelector('.ticket-inner')),
      pageStyle: [...document.querySelectorAll('style')].map(s => s.textContent).join(' | ').slice(0, 200),
    }, null, 1);
  })()`;
  await dbg.sendCommand('Emulation.setEmulatedMedia', { media: 'print' });
  await new Promise((r) => setTimeout(r, 500));
  const { result } = await dbg.sendCommand('Runtime.evaluate', { expression: expr, returnByValue: true });
  process.stdout.write('PRINT_LAYOUT ' + String(result.value) + '\n');
  await dbg.sendCommand('Emulation.setEmulatedMedia', { media: 'screen' });
  dbg.detach();

  if (pdfOut) {
    const buf = await win.webContents.printToPDF({
      printBackground: true,
      pageSize: { width: 8.2677, height: 5.8268 },
      margins: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    require('fs').writeFileSync(pdfOut, buf);
    process.stdout.write('PROBE_PDF ' + pdfOut + ' (' + buf.length + ' bytes)\n');
  }
  app.exit(0);
});
setTimeout(() => {
  process.stdout.write('PROBE_TIMEOUT\n');
  app.exit(2);
}, 60000);
