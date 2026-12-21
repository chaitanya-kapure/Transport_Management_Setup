// Empirical test: determine the units Electron's printToPDF expects for
// pageSize {width,height} by measuring the resulting PDF MediaBox (points).
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: false } });
  await win.loadURL('data:text/html,<html><body style="margin:0"><div style="width:100px;height:100px;background:red"></div></body></html>');

  const cases = [
    ['microns-210x148', { width: 210000, height: 148000 }],
    ['inches-8.27x5.83', { width: 8.2677, height: 5.8268 }],
    ['px96-210x148', { width: 210, height: 148 }],
  ];
  const outDir = app.getPath('temp');
  const results = [];

  for (const [name, size] of cases) {
    try {
      const buf = await win.webContents.printToPDF({
        pageSize: size,
        margins: { marginType: 'none' },
        printBackground: true,
      });
      const file = path.join(outDir, `pdf-units-${name}.pdf`);
      fs.writeFileSync(file, buf);
      const text = buf.toString('latin1');
      const m = text.match(/MediaBox\s*\[\s*([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)/);
      results.push(`${name}: ${m ? `MediaBox ${m[3]} x ${m[4]} pt` : 'no mediabox'} -> ${file}`);
    } catch (e) {
      results.push(`${name}: ERROR ${e.message}`);
    }
  }
  console.log('=== RESULTS ===');
  console.log(results.join('\n'));
  app.quit();
});
