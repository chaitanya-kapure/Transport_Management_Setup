// Empirical test: units of Margins {top,...} for printToPDF.
// Renders a red 100x100px block at the page's top-left; a top margin shifts it down.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function inflateStreams(buf) {
  const out = [];
  const s = buf.toString('latin1');
  let idx = 0;
  while (true) {
    const start = s.indexOf('stream', idx);
    if (start === -1) break;
    let dataStart = start + 6;
    if (s[dataStart] === '\r') dataStart++;
    if (s[dataStart] === '\n') dataStart++;
    const end = s.indexOf('endstream', dataStart);
    if (end === -1) break;
    const raw = buf.subarray(dataStart, end);
    try {
      out.push(zlib.inflateSync(raw).toString('latin1'));
    } catch {
      out.push(raw.toString('latin1'));
    }
    idx = end + 9;
  }
  return out;
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: false } });
  await win.loadURL(
    'data:text/html,<html><body style="margin:0"><div style="width:100px;height:100px;background:#ff0000"></div></body></html>'
  );

  const cases = [
    ['margin-none', { marginType: 'none' }],
    ['margin-top100', { marginType: 'custom', top: 100, right: 0, bottom: 0, left: 0 }],
    ['margin-top1', { marginType: 'custom', top: 1, right: 0, bottom: 0, left: 0 }],
    ['margin-top72', { marginType: 'custom', top: 72, right: 0, bottom: 0, left: 0 }],
  ];
  const results = [];
  for (const [name, margins] of cases) {
    try {
      const buf = await win.webContents.printToPDF({
        pageSize: { width: 8.2677, height: 5.8268 }, // 210x148mm in inches
        margins,
        printBackground: true,
      });
      const text = buf.toString('latin1');
      const m = text.match(/MediaBox\s*\[\s*([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)/);
      const pageH = m ? parseFloat(m[4]) : 0;
      // find fill rectangle "x y w h re"
      let rect = null;
      for (const stream of inflateStreams(buf)) {
        const r = stream.match(/([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+re/);
        if (r) {
          rect = { x: parseFloat(r[1]), y: parseFloat(r[2]), w: parseFloat(r[3]), h: parseFloat(r[4]) };
          break;
        }
      }
      results.push(
        `${name}: pageH=${pageH}pt rect=${JSON.stringify(rect)} => topOffset=${rect ? (pageH - rect.y - rect.h).toFixed(2) : '?'}pt`
      );
    } catch (e) {
      results.push(`${name}: ERROR ${e.message}`);
    }
  }
  console.log('=== MARGIN RESULTS (page height 420pt) ===');
  console.log(results.join('\n'));
  console.log('reference: 100px@96dpi = 75pt; 100px if interpreted as pt = 100pt');
  app.quit();
});
