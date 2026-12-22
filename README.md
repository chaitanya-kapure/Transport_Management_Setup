# Transport Booking & Billing Management System

A complete, **offline** Windows desktop application for a small Indian transport
booking & commission business. It replaces handwritten paper tickets with
digital entry, exact ticket printing, search/reprint, reports and backup.

The printed ticket reproduces the client's design PDF
(`Maharashtra_Faenal_First_Design.pdf`) exactly: the artwork is decoded from the
PDF itself and only the variable values are overlaid at coordinates measured
from it.

![Electron](https://img.shields.io/badge/Electron-34-blue) ![React](https://img.shields.io/badge/React-18-61dafb) ![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6) ![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003B57)

## Highlights

- **Home** — exactly two primary actions: **GENERATE NEW TICKET** and
  **SEARCH TICKETS**; settings/backup/dashboard in a small secondary strip.
- **Ticket printing from the design PDF** — 254 × 190.5 mm (10 × 7.5 in) page,
  Mode A (artwork + values, blank paper) and Mode B (values only, pre-printed
  stationery), printer selection, copies, Save PDF, and per-printer calibration
  (X/Y mm, scale, test page).
- **New / Edit Booking** — the form follows the printed ticket (truck & date,
  sender/receiver, loading/unloading, mobiles, goods, किराया). Unsaved changes
  are protected by a confirmation dialog on Back/Home.
- **Search / All Bookings** — filter by date range, truck no., receipt no., L, W,
  payment status; sort, paginate, CSV export; Open, Print A, Print B, edit,
  archive/restore. Reprinting never duplicates data.
- **Parties, Trucks & Drivers** masters with auto-fill and history.
- **Payments** with automatic balance/status recalculation and over-payment
  protection.
- **Reports** (10 kinds) with date filters, totals and CSV export.
- **Backup & Restore** with validation, safety backup and configurable policy.
- **Settings** for business details, numbering, print mode, paper/printer and
  global calibration.
- Everything runs **100 % offline**; no cloud, no paid APIs.

## Tech stack

| Layer | Technology |
|---|---|
| UI | React 18 + TypeScript + Vite + Tailwind CSS v4 + Lucide icons |
| Desktop | Electron 34 (context isolation, typed IPC) |
| Database | SQLite via better-sqlite3 (WAL, FK enforcement, prepared statements) |
| Build | electron-builder (NSIS installer) |
| Tests | Vitest, run under the Electron ABI |

## Quick start (development)

```bash
npm install
npm run rebuild:electron    # Electron-matched better-sqlite3 prebuild
npm run dev                 # Vite dev server + Electron
```

## Build commands

| Command | Purpose |
|---|---|
| `npm run typecheck` | TypeScript checks (renderer + main) |
| `npm test` | Database test suite (Vitest under Electron ABI) |
| `npm run build` | Production build (renderer + main) |
| `npm run rebuild:electron` | Download the Electron-matched native SQLite binary |
| `npm run dist` | Full release: typecheck → test → build → native prep → installer |
| `npm run dist:quick` | Fast release (skips typecheck/tests) |
| `npm start` | Run the built app without packaging |

## Key file locations

| Item | Location |
|---|---|
| Source | `electron/` (main process), `src/` (renderer), `tests/` (suite) |
| Ticket coordinates | `src/receipt/ticketLayout.ts` |
| Ticket template | `src/receipt/ReceiptTemplate.tsx` |
| Ticket artwork | `src/assets/ticket-bg.jpg` (decoded from the PDF) |
| Print/PDF service | `electron/services/printer.ts` |
| Production database | `%APPDATA%\Transport Management\transport.db` |
| Installer output | `release\TransportManagementSetup.exe` |

## Documentation

All project documentation lives in [`docs/`](docs/):

- [PROJECT_REQUIREMENTS.md](docs/PROJECT_REQUIREMENTS.md) — requirements & implementation status
- [RECEIPT_TEMPLATE_SPECIFICATION.md](docs/RECEIPT_TEMPLATE_SPECIFICATION.md) — ticket design, fields, modes
- [RECEIPT_FIELD_COORDINATES.md](docs/RECEIPT_FIELD_COORDINATES.md) — every measured coordinate
- [PRINTING_AND_CALIBRATION_GUIDE.md](docs/PRINTING_AND_CALIBRATION_GUIDE.md) — paper, printers, calibration
- [USER_MANUAL.md](docs/USER_MANUAL.md) — day-to-day usage
- [INSTALLATION_GUIDE.md](docs/INSTALLATION_GUIDE.md) — install, build, troubleshooting
- [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) — tables, migrations, data safety
- [BACKUP_RESTORE_GUIDE.md](docs/BACKUP_RESTORE_GUIDE.md) — backup strategy & recovery
- [FINAL_TEST_REPORT.md](docs/FINAL_TEST_REPORT.md) — test results & verification evidence

## Licence

UNLICENSED — private project, © 2026 Chaitanya Kapure.
