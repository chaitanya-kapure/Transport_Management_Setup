# Database Schema

SQLite database managed by `better-sqlite3` through the main process only
(the renderer never touches the database — all access goes through typed IPC).

**Location:** `%APPDATA%\Transport Management\transport.db`
**Engine settings:** `journal_mode = WAL` · `foreign_keys = ON` · `synchronous = NORMAL`

## 1. Conventions

- **Money = integer paise.** Every amount column ends in `_paise` and is an
  `INTEGER` (₹1 = 100 paise). No floating-point money; `CHECK (x >= 0)`
  constraints guard against negatives.
- **Dates = `TEXT` `yyyy-MM-dd`** (ISO, sortable) for business dates;
  `created_at`/`updated_at` use SQLite `datetime('now','localtime')`.
- **Soft deletes:** `archived INTEGER NOT NULL DEFAULT 0` on bookings/parties/
  trucks/drivers. Archived rows keep history and payments; lists exclude them
  by default.
- **Snapshots:** bookings copy party/truck/driver names and mobiles into their
  own columns so a receipt prints identically even if a master record is later
  edited or archived. Foreign keys link back with `ON DELETE SET NULL`.
- **Prepared statements only** — every query is parameterised.

## 2. Tables

### `parties`

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK AUTOINCREMENT | |
| name | TEXT NOT NULL | unique among non-archived (app-enforced, case-insensitive) |
| mobile | TEXT | 10-digit Indian mobile validated in app |
| address | TEXT | |
| archived | INTEGER DEFAULT 0 | soft delete |
| created_at | TEXT | localtime now |

Index: `idx_parties_name (name)`.

### `trucks`

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| number | TEXT NOT NULL | registration no., stored UPPERCASE |
| owner_name, owner_mobile | TEXT | |
| archived | INTEGER | soft delete |
| created_at | TEXT | |

Index: **UNIQUE** `idx_trucks_number (number)`.

### `drivers`

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| name | TEXT NOT NULL | |
| mobile | TEXT | |
| truck_id | FK → trucks(id) ON DELETE SET NULL | optional |
| archived | INTEGER | soft delete |
| created_at | TEXT | |

Index: `idx_drivers_name (name)`.

### `bookings` (core table)

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| receipt_no | TEXT NOT NULL **UNIQUE** | e.g. `TR-0001` |
| booking_date | TEXT NOT NULL | yyyy-MM-dd |
| status | TEXT DEFAULT 'booked' | `booked` \| `delivered` \| `cancelled` |
| party_id | FK → parties ON DELETE SET NULL | |
| party_name, party_mobile, party_address | TEXT | receipt snapshots |
| truck_id | FK → trucks ON DELETE SET NULL | |
| truck_number, truck_owner_name, truck_owner_mobile | TEXT | snapshot |
| driver_id | FK → drivers ON DELETE SET NULL | |
| driver_name, driver_mobile | TEXT | snapshot |
| loading_location, unloading_location | TEXT | कहां से / कहां तक |
| goods_description, quantity | TEXT | माल की जात / वजन |
| receiver_name | TEXT | पाने वाले श्री — **v2** |
| goods_marks | TEXT | दाग — **v2** |
| rate_paise | INTEGER ≥ 0 | रेट — **v2** |
| l_value | TEXT DEFAULT '' | ticket L box — **v3** |
| w_value | TEXT DEFAULT '' | ticket W box — **v3** |
| freight_paise | INTEGER ≥ 0 | भाड़ा |
| insurance_paise | INTEGER ≥ 0 | बीमा — **v2** |
| mandi_charges_paise | INTEGER ≥ 0 | मंडी खर्च — **v2** |
| foam_charges_paise | INTEGER ≥ 0 | फोम पत्र — **v2** |
| other_charges_paise | INTEGER ≥ 0 | legacy; prints in the blank किराया row |
| commission_paise | INTEGER ≥ 0 | earnings — never in payable |
| total_payable_paise | INTEGER | `freight + insurance + mandi + foam + other` |
| paid_paise | INTEGER | Σ payments |
| balance_paise | INTEGER | `max(total_payable − paid, 0)` |
| payment_status | TEXT | `pending` \| `partial` \| `paid` |
| remarks | TEXT | |
| archived | INTEGER | soft delete |
| created_at, updated_at | TEXT | |

Indexes: `booking_date`, `party_name`, `truck_number`, `payment_status`,
`archived`, and (v3) `l_value`, `w_value`.

Derived columns (`total_payable_paise`, `paid_paise`, `balance_paise`,
`payment_status`) are recomputed inside transactions by
`recalcBookingMoney()` whenever a booking or its payments change.

### `payments`

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| booking_id | INTEGER NOT NULL FK → bookings(id) **ON DELETE CASCADE** | |
| paid_at | TEXT | yyyy-MM-dd |
| amount_paise | INTEGER **> 0** | CHECK constraint |
| method | TEXT | `Cash` \| `UPI` \| `Bank Transfer` \| `Other` |
| remarks | TEXT | |
| created_at | TEXT | |

Indexes: `booking_id`, `paid_at`. A new payment may not exceed the booking's
outstanding balance (enforced in a transaction).

### `settings`

| Column | Type | Notes |
|---|---|---|
| key | TEXT PK | known keys only (whitelist in `repos/settings.ts`) |
| value | TEXT | numeric keys coerced back to number on read |

Stores business/receipt/printing/backup preferences with defaults, so a fresh
database works immediately.

Ticket-related keys:

| Key | Type | Default | Purpose |
|---|---|---|---|
| `business_name` | text | महाराष्ट्र हरियाणा ट्रांसपोर्ट कं. | Hindi company name (in the artwork) |
| `business_name_en` | text | MAHARASHTRA HARIYANA TRANSPORT CO. | English company name |
| `business_address` | text | full address | address band |
| `business_contact` | text | phone numbers, one per line | phone block |
| `pan_no` | text | AAXPU2622F | Pan No. |
| `lw_serial` | text | `15035.` | legacy W value used when a booking has no `w_value` |
| `print_mode` | `full` \| `overlay` | full | Mode A / Mode B default |
| `overlay_offset_x_mm`, `overlay_offset_y_mm` | number | 0 | global Mode B calibration (mm) |
| `overlay_scale_pct` | number | 100 | global Mode B scale (50–200) |
| `calib_map` | JSON text | `{}` | per-printer calibration `{ "<printer>": {x,y,scale} }` |
| `paper_size` | text | `custom` | `Ticket` \| `A4` \| `A5` \| `Letter` \| `custom` |
| `paper_width_mm`, `paper_height_mm` | number | **254 / 190.5** | ticket paper from the PDF MediaBox |
| `margin_*_mm` | number | **0** | the ticket layout handles its own spacing |
| `landscape` | 0 \| 1 | 0 | |
| `default_printer`, `default_copies` | text / number | '' / 1 | |
| `receipt_prefix`, `receipt_next`, `receipt_padding` | text / number | TR- / 1 / 4 | numbering |
| `auto_backup_daily`, `backup_on_exit`, `backup_keep` | number | | backup policy |

### `audit_logs`

| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| action | TEXT | create / update / archive / restore / delete / backup / restore-db / app |
| entity | TEXT | booking / party / truck / driver / payment / database / app |
| entity_id | TEXT | |
| details | TEXT | truncated to 1000 chars |
| created_at | TEXT | |

Index: `created_at`. Audit writing is best-effort and never breaks the main
operation.

### `schema_migrations`

| Column | Type | Notes |
|---|---|---|
| version | INTEGER PK | |
| applied_at | TEXT | |

Migrations run at startup inside a transaction (`electron/db/connection.ts`),
so old databases upgrade automatically and safely.

| Version | Change |
|---|---|
| 1 | Initial schema (parties, trucks, drivers, bookings, payments, settings, audit_logs) |
| 2 | Ticket columns on `bookings`: `receiver_name`, `goods_marks`, `rate_paise`, `insurance_paise`, `mandi_charges_paise`, `foam_charges_paise` (`ADD COLUMN` with defaults) |
| 3 | `bookings.l_value`, `bookings.w_value` + indexes `idx_bookings_l`, `idx_bookings_w` (`ADD COLUMN` with `''` default) |
| 4 | Conditional adoption of the verified ticket paper: `paper_width_mm` 210→254, `paper_height_mm` 148→190.5, margins 8→0 — **only** when the stored value is still the legacy default |

## 3. Relationship diagram

```
parties 1 ────< bookings >──── 1 trucks
                       │  │
                       │  └───< drivers (driver.truck_id → trucks)
                       │
                       └───< payments (CASCADE)
settings (key/value)   audit_logs   schema_migrations   (standalone)
```

## 4. Transactions

- **Create booking** — booking + optional advance payment + receipt counter,
  one transaction.
- **Record/delete payment** — payment row + booking recalculation, one
  transaction.
- **Restore backup** — safety backup → close → replace file → reopen + migrate.

## 5. Receipt numbering

`receipt_prefix` + zero-padded `receipt_next`. Generated inside the booking
transaction with a skip-used loop; the `UNIQUE` index is the final guarantee
against duplicates.

## 6. Integrity & safety

- `PRAGMA foreign_keys = ON` (verified by tests).
- Backup validation runs `PRAGMA integrity_check` plus required-table checks
  before any restore is allowed.
- WAL mode keeps readers non-blocking; backups checkpoint
  (`wal_checkpoint(TRUNCATE)`) before copying so a backup file is always a
  complete single-file database.
- The migrations never drop or rewrite existing data; v3 only adds columns and
  indexes, v4 only touches settings that are still at their legacy defaults.
