import { app, BrowserWindow, dialog } from 'electron';
import path from 'path';
import fs from 'fs';
import { openDatabase } from './db/connection';
import { registerIpc } from './ipc';
import * as backupSvc from './services/backup';
import { logAudit } from './repos/audit';

const isDev = !!process.env.VITE_DEV_SERVER_URL;

// Single instance — a second launch focuses the existing window instead.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
}

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: '#f8fafc',
    title: 'Transport Management',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL!);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', '..', 'renderer', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Automated startup verification: SMOKE_TEST=1 electron . — loads the app,
  // waits, reports renderer console errors and exits (0 = healthy).
  if (process.env.SMOKE_TEST) {
    const fs2 = require('fs') as typeof import('fs');
    const os2 = require('os') as typeof import('os');
    const resultPath = require('path').join(os2.tmpdir(), 'tms-smoke-result.json');
    const problems: string[] = [];
    const stage = (s: string) => {
      try {
        fs2.appendFileSync(resultPath, `${new Date().toISOString()} ${s}\n`);
      } catch {
        /* ignore */
      }
    };
    try {
      fs2.rmSync(resultPath, { force: true });
    } catch {
      /* ignore */
    }
    stage('smoke-hook-installed');
    // Signature differs across Electron versions: either
    // (event, {level, message}) or (event, level, message, line, sourceId).
    mainWindow.webContents.on('console-message', (_e: unknown, a: any, b: any) => {
      const level = typeof a === 'object' && a ? a.level : a;
      const message = typeof a === 'object' && a ? a.message : b;
      if (level >= 3) {
        problems.push(`console: ${message}`);
        stage(`console-error: ${message}`);
      }
    });
    mainWindow.webContents.on('did-fail-load', (_e, code, desc) => {
      problems.push(`did-fail-load: ${code} ${desc}`);
      stage(`did-fail-load: ${code} ${desc}`);
    });
    mainWindow.webContents.on('render-process-gone', (_e, details) => {
      problems.push(`render-process-gone: ${details.reason}`);
      stage(`render-process-gone: ${details.reason}`);
    });
    mainWindow.webContents.once('did-finish-load', () => {
      stage('did-finish-load');
      const nav = process.env.SMOKE_NAV;
      const shot = process.env.SMOKE_SHOT;
      const pdfOut = process.env.SMOKE_PDF;
      const finish = (ok: boolean) => {
        const result = { ok: ok && problems.length === 0, problems };
        stage(`SMOKE_RESULT ${JSON.stringify(result)}`);
        process.stdout.write(`SMOKE_RESULT ${JSON.stringify(result)}\n`);
        setTimeout(() => app.exit(result.ok ? 0 : 1), 300);
      };
      const afterNav = setTimeout(() => {
        void (async () => {
          try {
            if (nav) {
              await mainWindow!.webContents.executeJavaScript(
                `location.hash = ${JSON.stringify(nav)}; true`
              );
              await new Promise((r) => setTimeout(r, 3000));
              stage(`navigated ${nav}`);
            }
            if (shot) {
              const img = await mainWindow!.webContents.capturePage();
              fs2.writeFileSync(shot, img.toPNG());
              stage(`shot ${shot}`);
            }
            if (pdfOut) {
              // Ticket paper: 254 x 190.5 mm = 10 x 7.5 in (verified from the
              // source PDF's MediaBox). Override with SMOKE_PDF_W_IN/H_IN.
              const pw = Number(process.env.SMOKE_PDF_W_IN) || 10;
              const ph = Number(process.env.SMOKE_PDF_H_IN) || 7.5;
              const buf = await mainWindow!.webContents.printToPDF({
                printBackground: true,
                pageSize: { width: pw, height: ph },
                margins: { top: 0, right: 0, bottom: 0, left: 0 },
              } as never);
              fs2.writeFileSync(pdfOut, buf);
              stage(`pdf ${pdfOut} (${buf.length} bytes)`);
            }
            finish(true);
          } catch (err) {
            stage(`nav/shot error: ${(err as Error).message}`);
            finish(false);
          }
        })();
      }, nav || shot || pdfOut ? 1500 : 0);
      void afterNav;
      if (!nav && !shot && !pdfOut) {
        setTimeout(() => finish(true), 6000);
      }
    });
    setTimeout(() => {
      stage('TIMEOUT waiting for load');
      process.stdout.write('SMOKE_RESULT {"ok":false,"problems":["timeout waiting for load"]}\n');
      setTimeout(() => app.exit(2), 300);
    }, 30000);
  }
}

function initDatabase(): void {
  const dbPath = path.join(app.getPath('userData'), 'transport.db');
  try {
    openDatabase(dbPath);
    backupSvc.initBackupService(app.getPath('userData'));
    backupSvc.autoBackupIfDue();
    logAudit('app', 'start', app.getVersion());
  } catch (err) {
    dialog.showErrorBox(
      'Database error',
      `The application could not open its database.\n\n${(err as Error).message}\n\n` +
        `Database location: ${dbPath}\n\n` +
        'Your data has not been deleted. Try restoring a backup from another machine copy, ' +
        'or contact support.'
    );
    app.quit();
    throw err;
  }
}

app.whenReady().then(() => {
  initDatabase();
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  try {
    backupSvc.backupOnExitIfEnabled();
  } catch {
    /* never block quit */
  }
});

// Surface unexpected renderer errors instead of failing silently.
process.on('uncaughtException', (err) => {
  try {
    fs.appendFileSync(
      path.join(app.getPath('userData'), 'crash.log'),
      `[${new Date().toISOString()}] ${err.stack ?? err.message}\n`
    );
  } catch {
    /* ignore */
  }
});
