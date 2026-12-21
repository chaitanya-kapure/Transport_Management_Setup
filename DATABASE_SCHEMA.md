# Database Schema

SQLite database managed by `better-sqlite3` through the main process only
(the renderer never touches the database — all access goes through typed IPC).

**Location:** `%APPDATA%\Transport Management\transport.db`
**Engine settings:** `journal_mode = WAL` · `foreign_keys = ON` · `synchronous = NORMAL`

---

## 1. Conventions

- **Money = integer paise.** Every amount column ends in `_paise` and is an `INTEGER`
  (₹1 = 100 paise). No floating-point money anywhere; `CHECK (x >= 0)` constraints guard
  against negatives.
- **Dates = `TEXT` `yyyy-MM-dd`** (ISO, lexicographically sortable) for business dates;
  `created_at`/`updated_at` use SQLite `datetime('now','localtime')`.
- **Soft deletes:** `archived INTEGER NOT NULL DEFAULT 0` on bookings/parties/trucks/
  drivers. Archived rows keep full history and payments; lists exclude them by default.
- **Snapshots:** bookings copy party/truck/driver names & mobiles into their own columns so
  a receipt prints identically even if the master record is later edited or archived.
  Foreign keys (`party_id`, `truck_id`, `driver_id`) additionally link back to masters
  with `ON DELETE SET NULL`.
- **Prepared statements only** — all queries are parameterised (SQL-injection safe).

## 2. Tables

### `parties`
| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK AUTOINCREMENT | |
| name | TEXT NOT NULL | unique among non-archived (application-enforced, case-insensitive) |
| mobile | TEXT | optional, 10-digit Indian mobile validated in app |
| address | TEXT | |
| archived | INTEGER DEFAULT 0 | soft delete |
| created_at | TEXT | default localtime now |

Index: `idx_parties_name (name)`

### `trucks`
| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| number | TEXT NOT NULL | registration no., stored UPPERCASE |
| owner_name, owner_mobile | TEXT | |
| archived | INTEGER | soft delete |
| created_at | TEXT | |

Indexes: **UNIQUE** `idx_trucks_number (number)` — duplicate truck numbers are rejected at
the database level.

### `drivers`
| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| name | TEXT NOT NULL | |
| mobile | TEXT | |
| truck_id | INTEGER FK → trucks(id) ON DELETE SET NULL | optional association |
| archived | INTEGER | soft delete |
| created_at | TEXT | |

Index: `idx_drivers_name (name)`

### `bookings` (core table)
| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| receipt_no | TEXT NOT NULL **UNIQUE** | e.g. `TR-0001` — DB-level duplicate prevention |
| booking_date | TEXT NOT NULL | yyyy-MM-dd |
| status | TEXT DEFAULT 'booked' | `booked` \| `delivered` \| `cancelled` |
| party_id | FK → parties ON DELETE SET NULL | |
| party_name, party_mobile, party_address | TEXT | snapshot for receipts |
| truck_id | FK → trucks ON DELETE SET NULL | |
| truck_number, truck_owner_name, truck_owner_mobile | TEXT | snapshot |
| driver_id | FK → drivers ON DELETE SET NULL | |
| driver_name, driver_mobile | TEXT | snapshot |
| loading_location, unloading_location | TEXT | |
| goods_description, quantity | TEXT | |
| freight_paise | INTEGER ≥0 | truck freight |
| other_charges_paise | INTEGER ≥0 | |
| commission_paise | INTEGER ≥0 | **your earnings — never in payable** |
| total_payable_paise | INTEGER | `freight + other_charges` (commission excluded, always) |
| paid_paise | INTEGER | Σ payments |
| balance_paise | INTEGER | `max(total_payable − paid, 0)` |
| payment_status | TEXT | `pending` \| `partial` \| `paid` (derived from paid vs total) |
| remarks | TEXT | printed on receipt |
| archived | INTEGER | soft delete |
| created_at, updated_at | TEXT | |

Indexes: `booking_date`, `party_name`, `truck_number`, `payment_status`, `archived`

**Derived columns** (`total_payable_paise`, `paid_paise`, `balance_paise`,
`payment_status`) are recomputed inside transactions by `recalcBookingMoney()` whenever a
booking or its payments change — they are never hand-edited.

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

Indexes: `booking_id`, `paid_at`

Business rule enforced in a transaction: a new payment may not exceed the booking's
outstanding balance (clear error message otherwise).

### `settings`
| Column | Type | Notes |
|---|---|---|
| key | TEXT PK | known keys only (whitelist in `repos/settings.ts`) |
| value | TEXT | numeric keys coerced back to `number` on read |

Stores all business/receipt/printing/backup preferences with application defaults, so a
fresh database works immediately.

### `audit_logs`
| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK | |
| action | TEXT | create / update / archive / restore / delete / backup / restore-db / app |
| entity | TEXT | booking / party / truck / driver / payment / database / app |
| entity_id | TEXT | |
| details | TEXT | truncated to 1000 chars |
| created_at | TEXT | |

Index: `created_at`. Audit writing never breaks the main operation (best-effort try/catch).

### `schema_migrations`
| Column | Type | Notes |
|---|---|---|
| version | INTEGER PK | |
| applied_at | TEXT | |

Migrations run at startup inside a transaction (`electron/db/connection.ts`), so old
databases upgrade automatically and safely.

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

Financial operations are atomic:

- **Create booking** — inserts booking + optional advance payment + consumes the receipt
  counter, all in one transaction.
- **Record/delete payment** — inserts/deletes the payment then recalculates the booking's
  totals/status in the same transaction.
- **Restore backup** — safety backup → close → replace file → reopen + migrate.

## 5. Receipt numbering

`receipt_prefix` + zero-padded `receipt_next` (settings table). Generated inside the
booking transaction with a **skip-used loop**: if the counter was manually rolled back and
the number already exists, it increments until free. The `UNIQUE` index is the final
guarantee against duplicates.

## 6. Integrity & safety

- `PRAGMA foreign_keys = ON` (verified by tests).
- Backup validation runs `PRAGMA integrity_check` plus required-table checks before any
  restore is allowed.
- WAL mode keeps readers non-blocking; backups checkpoint (`wal_checkpoint(TRUNCATE)`)
  before copying so a backup file is always a complete, single-file database.
