// Probe layout under print media emulation to debug the blank-first-page PDF.
// Usage: npx electron scripts/print-probe.cjs "#/receipt/1"
const { app, BrowserWindow } = require('electron');
const path = require('path');

app.whenReady().then(async () => {
  const hash = process.argv[2] || '#/receipt/1';
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'dist', 'electron', 'electron', 'preload.js'),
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
    const out = {
      href: location.href,
      title: document.title,
      bodyText: (document.body.innerText || '').slice(0, 200),
      rootHTML: (document.getElementById('root') || {}).innerHTML ? (document.getElementById('root').innerHTML || '').slice(0, 300) : '(no root)',
      hasApi: typeof window.api,
    };
    return JSON.stringify(out, null, 1);
  })()`;
  await dbg.sendCommand('Emulation.setEmulatedMedia', { media: 'print' });
  await new Promise((r) => setTimeout(r, 500));
  const { result } = await dbg.sendCommand('Runtime.evaluate', { expression: expr, returnByValue: true });
  process.stdout.write(String(result.value) + '\n');
  dbg.detach();
  app.exit(0);
});
setTimeout(() => {
  process.stdout.write('PROBE_TIMEOUT\n');
  app.exit(2);
}, 40000);
