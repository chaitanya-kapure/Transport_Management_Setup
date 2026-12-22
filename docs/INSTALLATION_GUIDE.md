# Installation Guide

The application is fully offline. End users do not need Node.js, npm, Electron
or SQLite installed.

## 1. For end users (installing the app)

1. Run `TransportManagementSetup.exe`.
2. Windows SmartScreen may warn because the installer is not code-signed
   (no certificate). Choose **More info → Run anyway**.
3. Choose the installation folder (or keep the default
   `%LOCALAPPDATA%\Programs\Transport Management`) and install.
4. Start **Transport Management** from the desktop shortcut or the Start menu.

### Data location

All data is stored in `%APPDATA%\Transport Management\transport.db`
(SQLite). The installer does not overwrite it, and uninstalling does not delete
it. Back it up with the app's **Backup** page.

### Updating

Install a newer `TransportManagementSetup.exe` over the old version. The
database is upgraded automatically by additive migrations at startup
(schema v1 → v4 in this release) and existing bookings, payments and settings
are preserved. Keep the default paper adoption in mind: migration v4 changes
`paper_width_mm` 210 → 254, `paper_height_mm` 148 → 190.5 and margins 8 → 0
**only if those values were still untouched legacy defaults**.

## 2. For developers (building from source)

### Prerequisites

- Node.js 20+ (tested on v22.17.0) and npm
- Windows 10/11 x64 (the installer target)

### Build steps

```bash
npm install
npm run rebuild:electron      # Electron-matched better-sqlite3 prebuild + verify
npm run dist                  # typecheck -> tests -> build -> native prep -> installer
```

The native `better-sqlite3` binary targets Electron's ABI, so any script that
loads it must run under Electron:
`$env:ELECTRON_RUN_AS_NODE='1'; npx electron script.js`
(`npm test` does this automatically).

### Individual commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development mode (Vite HMR + Electron) |
| `npm run typecheck` | TypeScript verification (renderer + main) |
| `npm test` | Automated tests (run inside Electron for the native ABI) |
| `npm run build` | Production bundles in `dist/` |
| `npm run dist` | Full release pipeline incl. installer |
| `npm run dist:quick` | Installer only (skips typecheck/tests) |
| `npm start` | Run the built app unpackaged |

### Packaging configuration

`electron-builder` (`package.json → build`):

- NSIS installer, x64, artifact `TransportManagementSetup.exe`
- `appId com.chaitanya.transportmanagement`, product name `Transport Management`
- `better-sqlite3` is `asarUnpack`ed so the native module loads from disk
- Desktop and Start-menu shortcuts, uninstaller, icon `build/icon.ico`

### Source layout

```
electron/        main process: window, IPC, SQLite repos, services (printer, backup)
src/             renderer: React pages, components, receipt template, shared types
  receipt/       ticketLayout.ts (measured coordinates) + ReceiptTemplate.tsx
  assets/        ticket background and letterhead images
scripts/         measurement, asset generation, PDF verification helpers
tests/           Vitest database test suite
docs/            this documentation set
```

### Verification helpers

| Script | Purpose |
|---|---|
| `python scripts/measure_final.py` | Re-measure the reference PDF raster (JSON) |
| `python scripts/make_ticket_bg.py` | Rebuild `src/assets/ticket-bg.jpg` from the PDF |
| `python scripts/make_coords_doc.py` | Regenerate `docs/RECEIPT_FIELD_COORDINATES.md` |
| `python scripts/verify_pdfs.py a.pdf b.pdf` | Check page size, Mode A/B image content and value positions |
| `python scripts/make_overlay_proof.py b.pdf` | Build the Mode B overlay verification figure |

## 3. Troubleshooting

| Problem | Fix |
|---|---|
| `npm install` fails on `better-sqlite3` | Run `npm run rebuild:electron` (downloads the matching prebuild and verifies it) |
| `NODE_MODULE_VERSION 132` error under plain `node` | Expected: the binary targets Electron. Use `npm test` or `ELECTRON_RUN_AS_NODE=1 npx electron …` |
| App prints on A4 / scaled output | Set the ticket paper size in the printer driver too (see `PRINTING_AND_CALIBRATION_GUIDE.md`) |
| Artwork missing when printing Mode A | Enable "Background graphics" in the print dialog |
| Values shifted on pre-printed stationery | Calibrate per printer on the Print Calibration page |

## 4. File inventory after installation

```
%LOCALAPPDATA%\Programs\Transport Management\
  Transport Management.exe
  Uninstall Transport Management.exe
  resources\app.asar  (+ app.asar.unpacked\node_modules\better-sqlite3)
%APPDATA%\Transport Management\
  transport.db        <- your data (kept across upgrades/uninstall)
```
