# Final Test Report

**Application:** Transport Booking & Billing Management System
**Version:** 1.0.0 · **Platform:** Windows 10/11 x64
**Test date:** 2026-12-21
**Tester:** Automated suite + manual verification (build pipeline)

---

## 1. Summary

| Gate | Result |
|---|---|
| TypeScript typecheck (renderer + main process) | ✅ PASS — 0 errors |
| Automated test suite (Vitest, run under Electron ABI) | ✅ **35/35 PASS** |
| Production build (Vite + tsc) | ✅ PASS |
| Electron startup smoke test (all routes, console monitoring) | ✅ PASS — **12/12 routes**, 0 errors |
| Receipt replica verification (Mode A screenshot + PDF) | ✅ PASS — see §4 |
| Pre-printed stationery mode (Mode B screenshot + PDF) | ✅ PASS — values only, 1 page |
| **Rendered-label audit** (`scripts/label-check.cjs`) | ✅ PASS — 31/31 ticket labels, 0 forbidden labels, new/edit form routes clean |
| Booking form §7 order + ticket-only fields (screenshot) | ✅ PASS — see §5 |
| Side-by-side reference comparison (photo vs render) | ✅ generated — see §5 |
| Dashboard visual verification (screenshot) | ✅ PASS |
| Windows installer generation + silent install + installed-app smoke test | ✅ PASS — see §7 |

## 2. Automated tests — 35/35 passing

Command: `npm test` (Vitest executed with `ELECTRON_RUN_AS_NODE=1 electron …` so the
`better-sqlite3` native module matches the packaged ABI — plain `node` cannot load it).

| # | Area | Tests | Status |
|---|---|---|---|
| 1 | Database initialisation | tables created, foreign_keys ON, schema migration applied | ✅ 3 |
| 2 | Settings | defaults on fresh DB, persisted updates + numeric coercion, unknown keys ignored | ✅ 3 |
| 3 | Receipt numbers | sequential & unique (`TR-0001`, `TR-0002`), skip-used after manual counter rollback | ✅ 2 |
| 4 | Booking creation & money math | totals, paid/balance/status, advance payment record, invalid input rejection, update recalculates money | ✅ 5 |
| 5 | **Original ticket fields (schema v2)** | migration adds all 6 ticket columns; every variable field stored; किराया total = भाड़ा + बीमा + मंडी खर्च + फोम पत्र (commission excluded), update recalculates | ✅ 2 |
| 6 | Payments | partial payments → balance/status transitions, over-payment blocked, zero/negative amount rejected, payment deletion recalculates booking, pending list correctness | ✅ 5 |
| 7 | Retrieval/search/archival | search across receipt/party/truck/driver, date-range & status filters, pagination, soft-delete + restore | ✅ 4 |
| 8 | Parties/Trucks/Drivers | CRUD, duplicate rejection, archive/restore, party history totals | ✅ 3 |
| 9 | Dashboard & reports | stats derived from real rows, party-wise totals match DB, payments report totals, invalid date-range rejection | ✅ 4 |
| 10 | Backup & restore | valid backup created + validated, newest-first listing, non-DB file rejected, **full roundtrip**: backup → mutate → restore → data matches snapshot → DB still usable | ✅ 4 |

Notable bugs found & fixed by the suite:

- **Backup overwrite bug** — the safety backup created during restore originally ran in
  the same second as the snapshot and overwrote it (restoring the *new* data). Fixed with
  millisecond-precision backup filenames; regression covered by test 9.
- Receipt-counter rollback scenario covered by test 3 (skip-used loop).

## 3. Startup & route smoke tests

`SMOKE_TEST=1` hook in `electron/main.ts` loads the real app, navigates to each route,
monitors `console-message` (errors), `did-fail-load` and `render-process-gone`, then exits
non-zero if any problem was recorded.

| Route | Result |
|---|---|
| `#/` (Dashboard) | ✅ `{"ok":true,"problems":[]}` |
| `#/receipt/1` (Receipt preview) | ✅ |
| `#/bookings` | ✅ |
| `#/bookings/new` | ✅ |
| `#/bookings/1/edit` | ✅ |
| `#/parties` | ✅ |
| `#/fleet` | ✅ |
| `#/payments` | ✅ |
| `#/reports` | ✅ |
| `#/backup` | ✅ |
| `#/settings` | ✅ |
| `#/print-test` (calibration) | ✅ |

**12/12 routes clean — zero console errors, zero load failures.**

## 4. Receipt verification (highest-priority requirement)

The receipt is an **exact replica of the client's photographed original ticket**
(महाराष्ट्र हरियाणा ट्रांसपोर्ट कं.) — verified against the supplied photograph:

- **Fixed content** transcribed from the photo and hard-coded exactly (original spellings
  preserved): religious line, court line, Hindi/English company names, pill tagline,
  address band, **WhatsApp icon** (cropped from the client's own photo) next to the
  contact numbers, `L/W/No.` box, table headers (माल की जात · दाग · वजन · रेट · टोटल ·
  एडवांस), किराया rows (भाड़ा · बीमा · मंडी खर्च · फोम पत्र · blank · एडवांस · टोटल),
  Pan/TO PAY band, footer (मालिक की सही · गवाह · वास्ते : full company name in red),
  vertical printer mark, diagonal watermark, `लुज केला` art. Ganesha/truck/flower/
  WhatsApp images were cropped from the client's own photo (`src/assets/*.png`).
- **Contested labels settled by 8–12× zoom of the photograph** (client confirmed "photo
  text"): `दाग` (not नग), `मोटार मालिक मो.नं.` (not मोटर), `ड्रायवर का मो.नं.` (with य),
  footer `वास्ते :` (not बाकी).
- **Variable fields** are the only inputs: date, truck no., sender, receiver, from/to,
  owner/driver mobiles, goods type/marks/weight/rate, भाड़ा/बीमा/मंडी खर्च/फोम पत्र,
  advance, receipt no. (auto).
- **Rendered-label audit** (`scripts/label-check.cjs`, runs the real renderer and reads
  the rendered DOM): receipt = **31/31 required ticket labels present, 0 forbidden
  generic-invoice labels** (LORRY, Authorised, Remarks, Payment Status, Commission,
  Party Address, Amount in Words, बाकी), all sample dynamic values present
  (RJ 14 GK 9035 · 69120 · 2500 · 500 · 72120 · AAXPU2622F · 144 · 480), all 4 image
  assets loaded; `#/bookings/new` and `#/bookings/1/edit` = all §7 sections + ticket
  field labels present, all removed (non-ticket) fields absent.
- **Mode A screenshot** (`SMOKE_NAV='#/receipt/1'`) inspected side-by-side with the
  photograph: letterhead colours/layout, boxed DD/MM/YYYY date, form rows, green goods
  headers, pink table tint, watermark, किराया box, yellow Pan band + red TO PAY
  (amount left-aligned after the cell), footer — matched; zero-charge rows print blank,
  money prints plain with `/-` (e.g. `72120/-`), exactly like the original.
- **Mode B (pre-printed stationery) screenshot:** all fixed text, borders, backgrounds,
  headers and artwork hidden; **only values print**, at the same positions, shifted by the
  configured X/Y offset. Verified with offset 2 mm/1 mm applied.
- **PDF verification (both modes):** `printToPDF` output inspected structurally
  (`scripts/pdf-inspect.cjs`) and visually (`scripts/pdf-shot.cjs`):
  - Mode A → **1 page**, MediaBox 595.9×420 pt = 210×148 mm, 823 text operators (full
    ticket), Devanagari matras render correctly — no clipping/overlap.
  - Mode B → **1 page**, 95 text operators (values only), white background.
  - A **blank-first-page bug** was found and fixed during this round: the preview
    wrapper's padding pushed the (unbreakable, flex) ticket onto page 2. The print CSS
    now sizes the ticket to exactly one page — regression covered by the PDF page-count
    check in both modes.
- **Reprint/search:** old receipts reopen from **All Bookings** by receipt no./party/truck
  and print/PDF identically (data unchanged, schema migrated in place).
- **Not verified:** physical printer output (no printer attached in this environment) —
  alignment on real paper must be confirmed by the user via `/print-test` calibration.

### Print unit correctness (empirical, Electron v34.5.8)

Print/PDF units were verified against Electron's own source and by measuring generated
PDFs:

| API | Property | Unit | Verified by |
|---|---|---|---|
| `webContents.print` | `pageSize {width,height}` | **microns** | source (`mediaSize.height_microns`) |
| `webContents.print` | custom `margins` | **pixels @96 DPI** | source (`kSettingMarginTop` int) |
| `webContents.printToPDF` | `pageSize` | **inches** | measured MediaBox: 8.2677 in → 595.9 pt = 210 mm |
| `webContents.printToPDF` | `margins` | **inches** | source + validation error ("margins ≤ pageSize") |

`electron/services/printer.ts` implements these conversions; print success is reported
only from the **actual print callback** (`success`, `failureReason`) — never assumed.

## 5. Visual UI verification

| Screen | Evidence | Status |
|---|---|---|
| Receipt preview — Mode A | screenshot inspected — original-ticket replica matches the supplied photograph | ✅ |
| Receipt preview — Mode B (overlay) | screenshot inspected — values-only output at correct positions with offset applied | ✅ |
| Receipt PDF (both modes) | 1 page each, inspected structurally + visually | ✅ |
| **Side-by-side reference comparison** | composite PNG: reference photograph \| generated Mode A ticket, same height | ✅ generated |
| **New Booking form** | screenshot — §7 order (1-2 truck/date → 3 sender/receiver → 4 loading/unloading → 5 mobiles → 6 goods → 7 किराया → 8 generate/print), ticket-only fields | ✅ |
| Dashboard | screenshot inspected — 7 stat cards, CSS bar chart, commission summary, recent bookings/transactions tables, quick actions, all figures from DB | ✅ |

## 6. Static quality gates

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | ✅ exit 0 (both tsconfigs) |
| Tests | `npm test` | ✅ 35/35 |
| Production build | `npm run build` | ✅ `dist/renderer` + `dist/electron` emitted |
| Rendered-label audit | `npx electron scripts/label-check.cjs <route>` | ✅ receipt / new / edit routes pass |
| Native module ABI | `npm run rebuild:electron` | ✅ loads under Electron 34 (ABI 132) |

## 7. Packaging verification

Pipeline: `npm run dist` = typecheck → test → build → native-module prep →
`electron-builder --win`.

- **NSIS installer** target, x64, artifact name `TransportManagementSetup.exe`.
- Includes application icon (`build/icon.ico`), desktop + Start-menu shortcuts,
  uninstaller, product name/version metadata.
- `better-sqlite3` is `asarUnpack`ed (native module loads from real filesystem).
- One environment issue was found and resolved during packaging: extraction of the
  `winCodeSign-2.6.0` tool archive failed on two macOS symlink entries (Windows symlink
  privilege not held). The Windows tool content extracted completely; the electron-builder
  cache was finalized manually at
  `%LOCALAPPDATA%\electron-builder\Cache\winCodeSign\winCodeSign-2.6.0` (the exact path
  `CheckCache()` validates), after which packaging proceeded normally.

### Installer end-to-end verification (performed)

| Step | Result |
|---|---|
| `TransportManagementSetup.exe` produced | ✅ 84.2 MB, x64 NSIS, `latest.yml` + blockmap present |
| Silent install (`/S`) | ✅ completed |
| Installed binary | ✅ `%LOCALAPPDATA%\Programs\Transport Management\Transport Management.exe` |
| Uninstaller | ✅ `Uninstall Transport Management.exe` present |
| Desktop shortcut | ✅ `Transport Management.lnk` created |
| **Installed-app smoke test** (`SMOKE_TEST=1`, route `#/`) | ✅ exit 0, `{"ok":true,"problems":[]}` — no console errors |
| Packaged-app receipt render | ✅ screenshot byte-identical to dev build (99,697 B) |

## 8. Known limitations (documented, not defects)

1. **Receipt is a replica built from a photograph** — a few items could not be read with
   certainty and are flagged for the client in `USER_MANUAL.md` §4: the religious line
   (`॥ जय माँ भन मोरीवाली की जय ॥`) and the meaning of the handwritten `W` (`15035.`)
   value. The WhatsApp icon was cropped from the client's own photograph. These are plain
   text/settings/assets and adjustable without redesign.
2. **Commission is no longer an input on the booking form** (not on the original
   stationery). Values stored on existing bookings are preserved and still shown in
   Dashboard/Reports; newly created bookings record commission = 0. If commission entry
   is wanted later it can be added as an internal (non-ticket) field or on the Payments
   page without schema changes.
3. **Physical-printer alignment is untested** — no printer is attached in this
   environment. Screen, print preview and PDF are verified; paper alignment (especially
   Mode B on pre-printed stock) must be confirmed by the user with the `/print-test`
   calibration page and the Settings offsets.
4. **Code signing:** the installer is unsigned (no certificate available) — SmartScreen
   shows a warning on first run; expected for in-house distribution.
5. **Excel export:** reports export to CSV (opens in Excel); no `.xlsx` writer is bundled
   (free-library constraint, CSV chosen deliberately).
6. **No application password lock** — optional in the spec; local DB + OS user profile
   provide the protection. Can be added later without schema changes.
7. **Windows XP not supported** (per requirements); x64 only.

## 9. Conclusion

All required functional gates pass: database, bookings, parties, fleet, payments, reports,
backup/restore, settings, receipt generation and print/PDF pipeline are implemented,
typechecked, unit-tested (35/35), smoke-tested on every route and visually verified —
including the original-ticket replica in both print modes (Mode A complete / Mode B
pre-printed stationery) with single-page PDF output. The application builds into a
Windows installer and runs fully offline.
