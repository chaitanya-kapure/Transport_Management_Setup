# Final Test Report

**Application:** Transport Booking & Billing Management System
**Version:** 1.0.0 · **Platform:** Windows 10/11 x64
**Test date:** 2026-12-22
**Method:** automated suite, programmatic PDF verification, Electron smoke tests
(dev and packaged builds), installer build. No result below is assumed.

## 1. Summary of gates

| Gate | Result |
|---|---|
| TypeScript typecheck (renderer + main) | ✅ PASS — exit 0 |
| Automated test suite (Vitest under the Electron ABI) | ✅ **39/39 PASS** |
| Production build (Vite + tsc) | ✅ PASS |
| Full release pipeline `npm run dist` (typecheck → test → build → native prep → NSIS) | ✅ PASS — exit 0 |
| Windows installer produced | ✅ `release\TransportManagementSetup.exe` — 88,894,961 bytes (84.8 MB), plus `latest.yml` and blockmap |
| Dev-build startup/route smoke tests | ✅ 6/6 routes, 0 console errors |
| Packaged-app smoke test (`release\win-unpacked`, receipt route) | ✅ exit 0, `{"ok":true,"problems":[]}` |
| Receipt PDF verification, Mode A | ✅ PASS |
| Receipt PDF verification, Mode B | ✅ PASS |
| Mode B overlay verification image | ✅ generated (`docs/figures/mode-b-overlay-verification.png`) |
| Physical printer alignment | ⚠ **NOT verified** — no printer in this environment |

## 2. Automated tests — 39/39 passing

Command: `npm test` (Vitest executed under Electron so the `better-sqlite3`
native module matches the ABI).

The 35 pre-existing tests all still pass (database, settings, numbering,
booking money math, schema v2 fields, payments, search/archival, parties/
trucks/drivers, dashboard/reports, backup/restore roundtrip). Four new tests
were added:

| New test | Checks |
|---|---|
| L/W columns and indexes migrated | `l_value`, `w_value`, `idx_bookings_l`, `idx_bookings_w`, schema ≥ 3 |
| L/W stored on create and update | trimming and update persistence |
| Search by truck no, receipt no, L and W | each dedicated filter returns the booking; unknown L returns none |
| Verified ticket paper size (v4) | 254 × 190.5 mm, all margins 0, schema ≥ 4 |

## 3. Static gates

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | ✅ exit 0 (both tsconfigs) |
| Tests | `npm test` | ✅ 39/39 |
| Production build | `npm run build` | ✅ `dist/renderer` + `dist/electron` |
| Native module | `npm run rebuild:electron` | ✅ loads under Electron 34 (ABI 132) |

## 4. Startup & route smoke tests (development build)

`SMOKE_TEST=1` loads the real app, navigates with `SMOKE_NAV`, captures a
screenshot and reports console errors, failed loads and crashes.

| Route | Result |
|---|---|
| `#/` (Home) | ✅ `{"ok":true,"problems":[]}` + screenshot inspected |
| `#/bookings` (Search) | ✅ + screenshot inspected |
| `#/receipt/1` (both modes side by side) | ✅ + screenshot inspected |
| `#/receipt/1?only=B` | ✅ + screenshot inspected |
| `#/receipt/1?only=A` (PDF capture) | ✅ |
| `#/bookings/new` (form) | ✅ + screenshot inspected (Back/Home, L/W fields) |

## 5. Ticket rendering and print modes

The receipt is built from the design PDF itself: `src/assets/ticket-bg.jpg` is
the decoded page (cyan artboard margin flattened to white) and every value is
an absolutely positioned box from `src/receipt/ticketLayout.ts`.

### 5.1 PDF verification (`scripts/verify_pdfs.py`)

Both PDFs were produced by the real renderer (`printToPDF` through the smoke
harness) at the ticket paper size.

| Check | Mode A | Mode B |
|---|---|---|
| Page size | 254.00 × 190.50 mm | 254.00 × 190.50 mm |
| Artwork image present | ✅ 1 image | ✅ **0 images** (never printed in Mode B) |
| Text spans checked against measured FieldBoxes | ✅ all inside | ✅ all inside |
| Overall | ✅ PASS | ✅ PASS |

Checked values include the truck number, sender, receiver, loading/unloading
places, driver mobile, date digits (8 boxes), goods type/weight/rate/total,
किराया भाड़ा/बीमा/मंडी खर्च, TO PAY and टोटल amounts.

### 5.2 Overlay verification image

`scripts/make_overlay_proof.py` multiplies the actual Mode B print output over
the original artwork. `docs/figures/mode-b-overlay-verification.png` shows every
value inside its intended printed cell (the saved calibration shifts Mode B by
its configured 2 mm / 1 mm).

### 5.3 Bugs found and fixed during verification

1. **Sidebar hidden on screen** — a top-level `.no-print { display:none }` rule
   (pre-existing) hid every `.no-print` element on screen, not just when
   printing. Now scoped to `@media print`.
2. **Mode B preview blank** — the per-printer calibration scale is a percentage
   but was used as a CSS factor (100×). Fixed (`scale / 100`).
3. **Printed column header shifted the ticket** — the mode title/button row was
   not `no-print`, pushing the ticket ~13 mm down on paper. Found by analysing
   the PDF text matrices; fixed and re-verified.
4. **Smoke PDF used the old A4-ish page size** (210 × 148 mm). The harness now
   uses the ticket size 10 × 7.5 in.

## 6. Home screen and navigation

- Home (`#/`) is a standalone launcher with **exactly two primary actions**:
  GENERATE NEW TICKET and SEARCH TICKETS; Dashboard/Settings/Backup only in a
  small secondary text strip (screenshot inspected).
- The shared `PageHeader` renders **Back and Home on every secondary screen**.
  Receipt preview and calibration have explicit Back/Home buttons.
- New/Edit Booking intercepts Back and Home: if the form is dirty it shows
  "Discard unsaved changes?" before leaving.

## 7. Search and reprint

- Filters: free text, date range, truck no., receipt no., L, W, payment status,
  include archived.
- Row actions: Open, Print A, Print B, Edit, Archive/Restore.
- Print A/B opens the preview and auto-prints that mode (`?print=A|B`).
- Reprinting performs no database writes, so it cannot duplicate a booking or
  payment.

## 8. Printing and calibration

- Paper: 254 × 190.5 mm with 0 margins by default (`Ticket` preset available);
  `@page` matches the print `pageSize`; no scale factor is passed → 100 %.
- Printer selection and copies (default 1) are on the preview screen.
- Success/failure comes from Electron's real print callback; failures show the
  actual reason.
- Calibration page: printer selection, independent X/Y mm offsets, scale,
  Save, Reset, test page with rulers + Mode B origin crosshair, and the formula
  `original + offset = final`. Values are stored per printer in
  `settings.calib_map`, with global offsets as fallback. Mode B only.

## 9. Database safety

- No database was deleted or reset.
- Migrations are additive: v3 adds `l_value`, `w_value` + indexes; v4 only
  adopts the ticket paper when the stored values are still the untouched
  legacy defaults.
- Existing bookings/settings were opened and printed unchanged.
- Backup/restore roundtrip still covered by the suite.

## 10. Packaging

`npm run dist` completed with exit 0:
typecheck → tests → renderer/main build → Electron native module prep →
electron-builder NSIS.

| Item | Result |
|---|---|
| Installer | `release\TransportManagementSetup.exe` (88,894,961 bytes) |
| Update metadata | `latest.yml`, `TransportManagementSetup.exe.blockmap` |
| Unpacked app | `release\win-unpacked\Transport Management.exe` |
| Packaged-app smoke test | ✅ exit 0, `{"ok":true,"problems":[]}` on `#/receipt/1`, screenshot shows both modes |
| Code signing | ⚠ none (no certificate) — SmartScreen warning expected |
| Re-install over the existing installed copy | not run in this round; the packaged binary was verified instead |

## 11. §15 end-to-end checks (grouped A–H)

| Group | Scope | Result |
|---|---|---|
| A | Build & static gates (typecheck, production build) | ✅ |
| B | Automated database suite incl. migrations v3/v4 | ✅ 39/39 |
| C | Startup & route smoke tests | ✅ 6/6 |
| D | Home screen, Back/Home navigation, unsaved-changes guard | ✅ (code + screenshots) |
| E | Ticket form fields, L/W, Hindi labels, persistence | ✅ (suite + form screenshot) |
| F | Mode A print output | ✅ PDF verified |
| G | Mode B print output (values only, same coordinates) | ✅ PDF verified + overlay proof |
| H | Search/reprint, calibration, packaging & installer | ✅ (installer built; physical alignment not verifiable here) |

## 12. §19 report checklist (16 items)

1. **Source of truth respected** — artwork and coordinates come from the client PDF; the app was extended, not rebuilt. ✅
2. **Page size verified** — 720 × 540 pt = 254 × 190.5 mm, no rotation, all page boxes identical. ✅
3. **Page vs ticket artwork distinguished** — artwork 219.36 × 171.22 mm at (24.74, 9.39); cyan margin flattened to white and documented. ✅
4. **All changing fields printed** — L, W, No., truck, date, sender, receiver, from/to, owner/driver mobile, goods/marks/weight/rate/total, भाड़ा/बीमा/मंडी/फोम, advance, total, TO PAY. ✅
5. **Hindi preserved** — labels come from the artwork; `एडव्हांस`/`एडवांस` and `दाग` documented exactly as printed. ✅
6. **Home screen** — exactly two primary actions, secondary nav small. ✅
7. **Back + Home everywhere, no silent data loss** — shared header + confirmation on the booking form. ✅
8. **Mode A** — artwork + values, verified PDF contains the artwork image. ✅
9. **Mode B** — values only, verified PDF contains no artwork, same coordinates. ✅
10. **Print settings** — custom ticket paper, 100 %, printer, copies 1, real success/error reporting. ✅
11. **Calibration** — X/Y mm, per printer, test page, Save/Reset, `original + offset = final`. ✅
12. **Search & reprint** — date, truck, receipt, L, W; Open/Print A/Print B; no duplicates. ✅
13. **Database safety** — additive migrations only, existing data untouched, backup/restore tested. ✅
14. **Regression** — 35 old tests still pass (39 total), typecheck and build clean. ✅
15. **Documentation** — all required files delivered under `docs/` plus root `README.md`. ✅
16. **Installer** — NSIS installer built and packaged binary smoke-tested; physical printer alignment and code signing remain client/environment items. ✅/⚠

## 13. Not verified / limitations

1. **Physical alignment on the client's printer** — no printer is attached here.
   Screen, layout and PDF are verified; the calibration page must be used on the
   real hardware.
2. **L/W semantics** and the **`/-` amount suffix** are flagged for client
   confirmation.
3. **Unsigned installer** — no code-signing certificate.
4. Silent installation over the already-installed copy was not repeated this
   round; the unpacked packaged application was smoke-tested instead.
