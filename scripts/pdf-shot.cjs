// Render a PDF to PNG using Electron's built-in Chromium PDF viewer.
// Usage: npx electron scripts/pdf-shot.cjs <input.pdf> <output.png>
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

app.whenReady().then(async () => {
  const [, , pdfPath, outPath] = process.argv;
  const url = 'file:///' + path.resolve(pdfPath).replace(/\\/g, '/');
  const win = new BrowserWindow({
    width: 1200,
    height: 900,
    show: false,
    webPreferences: { plugins: true },
  });
  await win.loadURL(url);
  await new Promise((r) => setTimeout(r, 6000));
  const img = await win.webContents.capturePage();
  fs.writeFileSync(outPath, img.toPNG());
  process.stdout.write('PDF_SHOT_OK ' + outPath + '\n');
  app.exit(0);
});
setTimeout(() => {
  process.stdout.write('PDF_SHOT_TIMEOUT\n');
  app.exit(2);
}, 30000);
