# Transport Booking & Billing Management System

A complete, **offline** Windows desktop application for a small Indian transport booking &
commission-based transport business. Replaces handwritten paper receipts with digital data
entry, automatic receipt generation, printing, reports and backup — while reproducing the
business's **original ticket design** (महाराष्ट्र हरियाणा ट्रांसपोर्ट कं.) exactly, from the
client's photographed stationery.

![Tech](https://img.shields.io/badge/Electron-34-blue) ![React](https://img.shields.io/badge/React-18-61dafb) ![TS](https://img.shields.io/badge/TypeScript-5.8-3178c6) ![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003B57)

---

## Features

- **Dashboard** — real SQLite statistics: bookings (total/today/month), freight, commission,
  pending & received payments, recent bookings/transactions, monthly charts, quick actions.
- **New Booking / Edit Booking** — full form ordered like the ticket (truck → consignment
  → driver → goods → किराया charges) with party/truck/driver auto-fill from saved master
  data, live automatic calculations (Total Payable = भाड़ा + बीमा + मंडी खर्च + फोम पत्र;
  Balance = Total Payable − Advance). **Commission is stored separately and never added to
  the customer payable amount.** Save / Save & Generate Receipt / Save & Print / Reset.
- **Receipt (highest priority)** — an **exact replica of the client's original photographed
  ticket** (letterhead, images, Hindi wording, boxes, watermark), dedicated preview screen
  showing exactly what will be printed, **Mode A** (complete ticket) / **Mode B** (values
  only for pre-printed stationery, with X/Y offset + scale calibration), configurable paper
  size (A4 / A5 / Letter / custom dimensions), orientation, margins, printer selection and
  copies, print + save-as-PDF with proper callback handling (single-page PDF), and a
  **print calibration test page** with Devanagari samples.
- **All Bookings** — searchable (bill no / party / truck / driver), date-range and
  payment-status filters, sorting, pagination, CSV export, view/edit/receipt/**soft** delete
  with confirmation, restore.
- **Parties / Customers** — CRUD, search, archive/restore, booking history with totals
  (freight, commission, outstanding), auto-fill into new bookings.
- **Trucks & Drivers** — separate management with search, archive/restore and booking
  history; selectable while creating a booking.
- **Payments** — advance/partial/full payments, payment history per booking, method
  (Cash / UPI / Bank Transfer / Other), automatic balance & status recalculation,
  over-payment prevention, pending-payments view.
- **Reports** — 10 reports (daily/weekly/monthly/yearly bookings, commission, freight,
  payments, pending, party-wise, truck-wise) with date filters, totals, CSV export, print
  and PDF.
- **Backup & Restore** — one-click & folder-targeted backups, auto-daily backup, backup on
  exit, retention count, validated restore with automatic safety backup, open-in-explorer.
- **Settings** — business letterhead (Hindi/English name, contact, address, Pan No., L/W
  serial), receipt numbering (prefix/next/padding), receipt print mode (A/B) with
  calibration offsets, paper size/margins/printer/copies, currency symbol, date format —
  all editable without touching source code.
- **Security** — context isolation, sandboxed preload bridge, typed IPC only, parameterised
  SQL, no renderer DB access, soft deletes (records are archived, never silently destroyed).

## Tech stack

| Layer | Technology |
|---|---|
| UI | React 18 + TypeScript + Vite + Tailwind CSS v4 + Lucide icons |
| Desktop | Electron 34 (context isolation, typed IPC) |
| Database | SQLite via better-sqlite3 (WAL, FK enforcement, prepared statements) |
| Build | electron-builder (NSIS installer) |
| Tests | Vitest (35 tests, run under the Electron ABI) |

Everything runs **100 % offline** — no cloud, no paid APIs, no subscription, no internet
required after installation.

## Quick start (development)

```bash
npm install                 # install dependencies
npm run rebuild:electron    # fetch Electron-matched better-sqlite3 prebuild (no compiler needed)
npm run dev                 # Vite dev server + Electron
```

## Build commands

| Command | Purpose |
|---|---|
| `npm run typecheck` | TypeScript checks (renderer + main process) |
| `npm test` | Run the 35-test suite (Vitest under Electron ABI) |
| `npm run build` | Production build (renderer + main process) |
| `npm run rebuild:electron` | Download Electron-matched native SQLite binary |
| `npm run dist` | **Full release**: typecheck → test → build → native prep → installer |
| `npm run dist:quick` | Fast release (skips typecheck/tests) |
| `npm start` | Run the built app without packaging |

## Key file locations

| Item | Location |
|---|---|
| Source code | `electron/` (main), `src/` (renderer), `tests/` (suite) |
| Receipt template | `src/receipt/ReceiptTemplate.tsx` |
| Print/PDF service | `electron/services/printer.ts` |
| Backup service | `electron/services/backup.ts` |
| Production database | `%APPDATA%\Transport Management\transport.db` |
| Default backups | `%APPDATA%\Transport Management\backups\` |
| Installer output | `release\TransportManagementSetup.exe` |

## Documentation

- [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md) — build, install, uninstall, troubleshooting
- [USER_MANUAL.md](USER_MANUAL.md) — full usage guide + original-ticket receipt layout, print modes & calibration
- [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) — tables, relationships, money handling
- [BACKUP_RESTORE_GUIDE.md](BACKUP_RESTORE_GUIDE.md) — backup strategy & recovery
- [FINAL_TEST_REPORT.md](FINAL_TEST_REPORT.md) — test results & verification evidence

## Licence

UNLICENSED — private project, © 2026 Chaitanya kapure.
