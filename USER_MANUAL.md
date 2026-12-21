# User Manual

Transport Booking & Billing Management System — complete usage guide for the business
owner and staff.

---

## 1. Getting started

Launch **Transport Management** from the desktop shortcut. The left sidebar contains all
modules:

1. Dashboard · 2. New Booking · 3. All Bookings · 4. Parties / Customers ·
5. Trucks & Drivers · 6. Payments · 7. Reports · 8. Backup & Restore · 9. Settings

**First-time setup:** open **Settings** and fill in the Business Information printed on the
ticket — Hindi company name, English company name, contact numbers, address, Pan No. and
L/W serial — plus Receipt Numbering. Defaults ship pre-filled with the original ticket's
letterhead.

## 2. Dashboard

Shows live figures calculated from the database (nothing is hardcoded):

- **Summary cards:** Total / Today's / This Month's Bookings, Total Freight, Total
  Commission, Pending Payments, Received Payments.
- **Monthly Booking Statistics** bar chart and **Monthly Commission Summary**.
- **Recent Bookings** (click a row to open its receipt) and **Recent Transactions**.
- **Quick actions:** *New Booking*, *View All Bookings*.

With no data, a welcome screen offers a direct link to create the first booking.

## 3. New Booking

Route: **New Booking** (or *Edit* from All Bookings).

| # | Section | Fields |
|---|---|---|
| 1–2 | Truck & Date (ट्रक नं. · दिनांक) | Truck No\* (pick a saved truck to auto-fill the owner's mobile), Booking Date\*, Receipt No (read-only preview of the ticket's `No.`) |
| 3 | Sender & Receiver (भेजने वाले श्री · पाने वाले श्री) | Sender — भेजने वाले श्री\* (pick an existing party to auto-fill), Receiver — पाने वाले श्री |
| 4 | Loading & Unloading (कहां से · कहां तक) | Loading — कहां से, Unloading — कहां तक |
| 5 | Mobile Numbers (मो. नं.) | Truck Owner — मोटार मालिक मो.नं.\*, Driver — ड्रायवर का मो.नं.\* |
| 6 | Goods (माल की जात) | Goods Type — माल की जात, Marks — दाग, Weight — वजन, Rate — रेट (₹ per unit) |
| 7 | किराया (Freight & Charges) | Freight — भाड़ा\*, Insurance — बीमा, Mandi Charge — मंडी खर्च, Foam Sheet — फोम पत्र, Advance — एडवांस (create only; on edit the recorded **Total Received** is shown), auto-calculated **Total Payable** and **Balance — TO PAY** |
| 8 | Generate & Print | Save Booking · Save & Generate Receipt · Save & Print · Reset Form |

The form contains **only fields that correspond to handwritten/variable areas of
the printed ticket** (§7 of the receipt specification). Party Address, Remarks,
Payment Status, Commission, Sender Mobile and Status selectors are *not* shown —
they are not on the original stationery. Existing values stored on old bookings
are preserved untouched when you edit and re-save them.

**Money rules**

- Enter amounts in rupees; they are stored as exact integer paise (no rounding errors).
- `Total Payable = भाड़ा + बीमा + मंडी खर्च + फोम पत्र` (+ legacy Other Charges on old
  bookings) — **Commission is never included**; commission recorded on older bookings
  stays in the database and keeps appearing in Dashboard/Reports, but it is no longer
  an input on the ticket-only booking form.
- `Balance = Total Payable − Advance/Received` — the balance is what the ticket prints as
  **TO PAY**.
- The goods table's **टोटल** column prints `वजन × रेट` automatically; **एडवांस** shows the
  amount received. Zero charges print blank on the ticket, exactly like the original.

**Buttons**

- **Save Booking** — saves and returns to the booking list.
- **Save & Generate Receipt** — saves and opens the receipt preview.
- **Save & Print** — saves, opens the receipt and sends it to the print dialog.
- **Reset Form** — clears the form (asks for confirmation if you have unsaved edits).

**Validation:** required sender name, truck number, valid date, valid amounts, valid 10-digit
mobile numbers for the truck owner and driver, duplicate receipt numbers are impossible (the
counter is atomic). Errors appear inline and as toast messages; your input is never discarded
on failure.

## 4. Receipt (preview & printing) — the most important screen

Opened from any booking (row action *View/Receipt*, dashboard row click, or after save).

- The preview shows **exactly** what will be printed, on the exact paper size.
- **Toolbar:** printer selection (or *System default*), number of copies, paper dimensions
  readout (`W × H mm`), **Print**, **Save PDF**.

### The ticket — exact replica of the original

> ✅ The receipt template (`src/receipt/ReceiptTemplate.tsx`) is a **faithful replica of
> the client's photographed original ticket** (महाराष्ट्र हरियाणा ट्रांसपोर्ट कं.), including
> the letterhead, images (Ganesha, truck, flowers), Hindi wording, box layout, colours and
> the diagonal watermark. Every fixed string is preserved exactly as printed on the
> original — including its original spellings.

Structure (top → bottom), identical to the photograph:

1. **Letterhead** — religious line `॥ जय माँ भन मोरीवाली की जय ॥` ·
   `(रैवर न्यायालय के अन्तर्गत)` · Ganesha + truck photos · yellow Hindi company name ·
   indigo pill `ट्रांसपोर्ट कॉन्ट्रैक्टर्स एवं कमिशन एजेन्ट` · English name ·
   `Transport Contratcers And Commision Agent` · **WhatsApp icon** + contact numbers ·
   **L / W / No.** box (No. = receipt number) · red address band.
2. **Form rows** — `ट्रक नं.` + boxed `दिनांक` (DD/MM/YYYY digit boxes) ·
   `भेजने वाले श्री` / `कहां से` · `पाने वाले श्री` / `कहां तक` ·
   `मोटार मालिक मो.नं.` / `ड्रायवर का मो.नं.`
3. **Goods table** (green headers) — `माल की जात | दाग | वजन | रेट | टोटल | एडवांस`
   with the diagonal watermark, flower art and red `लुज केला`, next to the red
   **किराया** box — `भाड़ा · बीमा · मंडी खर्च · फोम पत्र · (blank) · एडवांस · टोटल`.
4. **Yellow `Pan No.` band + red `TO PAY`** + balance amount (`/-` suffix).
5. **Footer** — `मालिक की सही` · `गवाह` · `वास्ते : <full company name, red>` +
   vertical printer mark.

Amounts print exactly like the original: plain figures, no ₹ symbol and no digit grouping
(e.g. `69120`), with `/-` on TO PAY and टोटल.

### Print modes (Settings → Receipt Print Mode)

| Mode | What prints | Use when |
|---|---|---|
| **Mode A — Complete receipt** | The whole ticket: frame, letterhead, labels, values | Plain paper (default) |
| **Mode B — Pre-printed stationery** | **Only the filled-in values**; all fixed text, borders, backgrounds and headings are hidden, positions preserved, shifted by the calibration offsets and scaled | The client's already-printed stationery |

- **Mode B calibration:** set *Horizontal/Vertical offset (mm)* and *Print scale (%)* in
  Settings, then use **Open Calibration Page** (`/print-test`) — it shows a bordered test
  page with corner markers, a 1 cm ruler, Latin + Devanagari samples and applies the same
  Mode B offset/scale so you can line values up with your stationery before printing.
- Paper size is fully configurable (A4/A5/Letter/custom W×H mm, landscape, margins) —
  nothing assumes A4.

### Printing notes

- Print/PDF results are reported from the actual print callback — success is only claimed
  when the print job really completed; failures (no printer, cancelled job) show an
  explicit message.
- **Save PDF** produces a single page matching the preview exactly (the print CSS sizes
  the ticket to exactly one page, so PDFs never gain a blank first page).
- Previous receipts can be reprinted any number of times from **All Bookings**; search by
  receipt number, party or truck to find them.

### Items to confirm against the original (not invented — please verify)

> The following could not be read with certainty from the supplied photograph; they were
> transcribed as best as possible and are easy to change in Settings / the template:
>
> 1. **Religious line** — read as `॥ जय माँ भन मोरीवाली की जय ॥` (blurry in the photo —
>    please confirm the exact wording).
> 2. **L / W / No. box** — meaning of the handwritten `W` value (we print `15035.` from
>    Settings → *L/W serial*; `L` is blank as on the original). Confirm what L and W
>    stand for in your stationery.
> 3. **WhatsApp icon** — the small WhatsApp logo in the original header was not
>    reproduced (only the phone numbers print).
> 4. **Paper size** — the photo does not reveal the exact sheet size; the default is
>    210 × 148 mm (A5 landscape). Set your real stationery size in Settings → Paper.

## 5. All Bookings

- **Search** by bill number, party, truck or driver (debounced).
- **Filters:** From/To dates, Payment Status (pending/partial/paid), *Include archived*.
- **Sortable columns** (click a header), **pagination** (25 per page), **CSV export**.
- **Row actions:** View receipt · Edit · Receipt · Delete (archive, with confirmation) ·
  Restore (when *Include archived* is on).

Deletion is a **soft delete** — records are archived, never silently destroyed, and can be
restored.

## 6. Parties / Customers

Add / edit / search parties; **View History** shows total freight, total commission and
outstanding balance plus every booking of that party. Archiving hides a party from new
bookings without deleting history. Selecting a party in New Booking auto-fills mobile and
address.

## 7. Trucks & Drivers

Two tabs with identical controls (search, include archived, add/edit, history):

- **Trucks:** registration number (auto-uppercased, unique), owner name/mobile.
- **Drivers:** name, mobile, optional associated truck.

Both are selectable in the New Booking form to auto-fill their details.

## 8. Payments

- **Summary cards:** Outstanding Total, Pending Count, Received This Month, Total Received.
- **Pending Payments** table → **Record Payment** per booking: date, amount (prefilled
  with the balance), method (Cash/UPI/Bank Transfer/Other), remarks.
  - Paying more than the outstanding balance is **blocked** (with a clear message) unless
    you intentionally record an adjustment via remarks on a corrected booking.
- **Payment History:** pick any booking to see all payments; a payment can be deleted
  (confirmed) — the booking balance and status recalculate automatically.
- Statuses: `pending` (nothing received) → `partial` → `paid`.

## 9. Reports

Pick one of the **10 reports** (Daily/Weekly/Monthly/Yearly bookings, Commission, Freight,
Payments, Pending Payments, Party-wise, Truck-wise), set **From → To**, then **Run Report**.

- Results table with a totals row (all figures from real data).
- **Export CSV**, **Print**, **Save PDF** (uses your configured paper size/margins).
- Filters/toolbar are excluded from printing.

## 10. Backup & Restore

See **[BACKUP_RESTORE_GUIDE.md](BACKUP_RESTORE_GUIDE.md)** for the full procedure.
Summary: **Backup Now** (default folder or choose one), a list of existing backups with
*Restore* (validated + confirmed + automatic safety backup), and settings for automatic
daily backup, backup-on-exit, custom folder and retention count.

## 11. Settings

| Group | Fields |
|---|---|
| Business Information | Company name (Hindi), Company name (English), Contact numbers (one per line), Address, Pan No., L/W serial — all printed on the ticket letterhead |
| Receipt Numbering | Prefix (e.g. `TR-`), next number, padding (4 → `TR-0001`) |
| Receipt Print Mode | Mode A (complete) / Mode B (pre-printed stationery), horizontal & vertical calibration offset (mm), print scale (%), **Open Calibration Page** |
| Paper & Printing | Paper size (A4/A5/Letter/custom W×H mm), landscape, margins (mm), default printer, default copies |
| Format | Currency symbol (₹), date format (DD/MM/YYYY, YYYY-MM-DD, MM/DD/YYYY) |

**Print calibration:** open **Settings → Receipt Print Mode → Open Calibration Page**
(or `/print-test`) — it prints a bordered test page with corner markers, a 1 cm ruler,
Latin text samples and Devanagari samples from the ticket. In Mode B it applies the same
offset/scale as the receipt, so you can line values up with your pre-printed stationery.
If the border is clipped or misaligned, adjust margins/paper size in Settings and re-test
before printing real receipts.

## 12. Keyboard & UX notes

- All controls are reachable by `Tab`; forms submit with `Enter` where sensible.
- Toasts confirm every action; destructive actions always ask for confirmation.
- Dates display per your configured format; money uses Indian digit grouping in the app
  (₹1,23,456.78) — **on the printed ticket amounts appear plain** (e.g. `69120`), exactly
  like the original stationery.
- The app remembers nothing online — closing and reopening keeps all data locally.

## 13. Where my data lives

| Data | Path |
|---|---|
| Database | `%APPDATA%\Transport Management\transport.db` |
| Backups | `%APPDATA%\Transport Management\backups\` (or your configured folder) |
| Crash log | `%APPDATA%\Transport Management\crash.log` |

Copying `transport.db` (with the app closed) is a valid manual backup.
