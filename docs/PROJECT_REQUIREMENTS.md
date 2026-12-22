# Project Requirements & Implementation Status

The project is an existing offline Electron + React + SQLite transport
management application. This document records the requirements the ticket work
had to satisfy and where each one is implemented and evidenced.

## 1. Source of truth

| Requirement | Implementation |
|---|---|
| The client PDF is the only source of truth for ticket artwork, dimensions and labels | `src/assets/ticket-bg.jpg` is decoded directly from `Maharashtra_Faenal_First_Design.pdf` by `scripts/make_ticket_bg.py`; every coordinate in `src/receipt/ticketLayout.ts` is measured from it by `scripts/measure_final.py` |
| Measure exact field coordinates instead of guessing | `docs/RECEIPT_FIELD_COORDINATES.md` (generated) |
| Do not rebuild the app from scratch | Existing architecture (Electron main/preload/renderer, better-sqlite3, React Router, Vite) unchanged |
| Do not delete or reset the database | All changes are additive migrations v3/v4; existing rows are preserved |
| Preserve working features | 35 pre-existing tests still pass, plus 4 new ones (39/39) |

## 2. Page and ticket geometry

| Requirement | Implementation |
|---|---|
| Page size verified, not assumed | 720 × 540 pt = 254 × 190.5 mm, verified from MediaBox/CropBox/TrimBox/BleedBox/ArtBox |
| Page size distinguished from physical ticket artwork | Artwork is 219.36 × 171.22 mm at (24.74, 9.39) mm; the cyan artboard margin is documented and flattened to white |
| Paper is the ticket paper, never A4 | Default paper 254 × 190.5 mm, margins 0; `Ticket` preset in Settings; migration v4 adopts the value only when the old default was untouched |

## 3. Ticket fields

All values from the requirement list are printed at their measured positions:
L, W, No., truck number, date, `भेजने वाले श्री`, `पाने वाले श्री`, `कहां से`,
`कहां तक`, owner mobile, driver mobile, `दाग`, weight, rate, total, advance,
`भाड़ा / बीमा / मंडी खर्च / फोम पत्र`, advance, total and TO PAY.

| Requirement | Implementation |
|---|---|
| Inputs follow the printed ticket | New Booking sections 1–8 mirror the ticket's order |
| Hindi preserved exactly | Labels come from the artwork itself; the two original spellings `एडव्हांस` / `एडवांस` are documented in `RECEIPT_TEMPLATE_SPECIFICATION.md` §4 |
| Per-ticket L and W | `bookings.l_value` / `bookings.w_value` (schema v3), legacy `settings.lw_serial` fallback for W |

## 4. Home screen and navigation

| Requirement | Implementation |
|---|---|
| Exactly two primary actions: GENERATE NEW TICKET / SEARCH TICKETS | `src/pages/Home.tsx`, route `/` (standalone launcher) |
| Settings/backup only as secondary nav | Small text strip under the two cards; full sidebar stays on the other screens |
| Back **and** Home on every secondary screen | `PageHeader` (`src/components/ui.tsx`) renders both by default; receipt preview and calibration page have explicit buttons |
| Back must not discard unsaved data | New/Edit Booking intercepts Back and Home with a "Discard unsaved changes?" confirmation |

## 5. Printing

| Requirement | Implementation |
|---|---|
| Two modes from one design | `ReceiptTemplate` `mode="A" | "B"`; `?only=A|B` preview; side-by-side preview with a Print button per mode |
| Mode A = PDF artwork as background + overlaid values | Artwork image + absolute FieldBoxes |
| Mode B = values only, same coordinates, no artwork printed | Artwork has class `tk-bg--preview`, hidden by `@media print`; verified from the PDF (0 images) |
| Custom paper, not A4 | `@page { size: 254mm 190.5mm; margin: 0 }` + `pageSize` in microns for the printer |
| 100 % scale | No scale factor is passed to `webContents.print` / `printToPDF` (Electron default is 100 %) |
| Printer selection and copies (default 1) | Printer dropdown + copies input on the preview; defaults from Settings |
| Clear errors, no false success | Success is reported only from Electron's print callback (`success`, `failureReason`); failures are shown as errors |
| Do not claim physical alignment verified | Only screen, layout and PDF are verified; the report says so explicitly |

## 6. Calibration

| Requirement | Implementation |
|---|---|
| Independent X/Y mm offsets | X and Y inputs on the calibration page |
| Printer selection | Printer dropdown; values are stored per printer |
| Test page | Printed calibration sheet with a Mode B origin crosshair, rulers and text samples |
| Save / Reset | Buttons persist or clear the calibration |
| Per printer if supported | `settings.calib_map` JSON keyed by printer name; global offsets are the fallback |
| `original + offset = final` | Documented and displayed on the calibration page |

## 7. Search and reprint

| Requirement | Implementation |
|---|---|
| Search by date, truck no, receipt/No., L, W | From/To date, Truck No., Receipt No., L and W filters (`BookingQuery` + indexed SQL `LIKE` queries) |
| Results table with Open / Print A / Print B | Row actions open the preview or auto-print the chosen mode (`?print=A|B`) |
| No duplicates on reprint | Reprinting only renders and prints; it never writes to the database (no new booking or payment is created) |

## 8. Database safety

| Requirement | Implementation |
|---|---|
| Additive migrations only | v3 adds `l_value`, `w_value` + indexes; v4 conditionally updates paper settings |
| Existing data preserved | Columns have defaults; old rows keep working with the `lw_serial` fallback |
| Backup before restore | Existing backup service (safety backup on restore) unchanged and tested |
| Regression tests | `tests/db.test.ts`: 39 tests including migration, L/W storage/search, paper defaults, backup roundtrip |

## 9. Deliverables

- `docs/RECEIPT_FIELD_COORDINATES.md` (mandatory), `docs/RECEIPT_TEMPLATE_SPECIFICATION.md`,
  `docs/PROJECT_REQUIREMENTS.md`, `docs/PRINTING_AND_CALIBRATION_GUIDE.md`,
  `docs/USER_MANUAL.md`, `docs/INSTALLATION_GUIDE.md`, `docs/DATABASE_SCHEMA.md`,
  `docs/FINAL_TEST_REPORT.md`, root `README.md`.

## 10. Out of scope / not software-verifiable

- Physical alignment on the client's real printer and pre-printed stationery.
- The meaning of the L/W serial boxes and the `/-` amount suffix (client
  confirmation).
- Code signing of the installer (no certificate in this environment).
