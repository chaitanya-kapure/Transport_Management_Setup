# User Manual

## 1. Getting started

Launch **Transport Management**. The **Home** screen offers exactly two primary
actions:

- **GENERATE NEW TICKET** — fill in a new booking and print it.
- **SEARCH TICKETS** — find, reprint or edit an existing ticket.

Settings, Backup and Dashboard are reachable from the small strip below the two
cards, or from the sidebar on any other screen. Every secondary screen has
**Back** and **Home** buttons at the top.

The application is fully offline; all data stays on this computer.

## 2. Dashboard

Reachable from the sidebar or the Home strip. Shows totals (bookings, freight,
commission, payments), a monthly chart and recent bookings. Read-only.

## 3. New Booking / Generate Ticket

Open it with **GENERATE NEW TICKET** or **New Booking**.

The form follows the printed ticket, section by section:

1. **Truck & Date** — ट्रक नं., दिनांक, the receipt No. preview, and the
   per-ticket **L** and **W** serial values.
2. **Sender & Receiver** — भेजने वाले श्री, पाने वाले श्री.
3. **Loading & Unloading** — कहां से, कहां तक.
4. **Mobile Numbers** — मोटार मालिक मो.नं., ड्रायवर का मो.नं.
5. **Goods** — माल की जात, दाग, वजन, रेट.
6. **किराया** — भाड़ा, बीमा, मंडी खर्च, फोम पत्र, एडवांस. The live summary
   shows Total Payable, Paid and the TO PAY balance.

Buttons at the bottom:

- **Save Booking** — stores it and stays on a fresh form.
- **Save & Generate Receipt** — stores it and opens the preview.
- **Save & Print** — stores it and opens the preview, printing automatically.
- **Reset Form** — clears the form (asks first if there are unsaved changes).

Picking a known truck or party auto-fills its stored mobile/address. Leaving
without saving asks for confirmation; nothing typed is discarded silently.

## 4. Receipt preview and printing

The preview shows the **same ticket twice**, side by side:

- **Mode A — complete ticket**: the original artwork plus your values. Print on
  blank paper.
- **Mode B — values only**: for the client's pre-printed stationery. The
  artwork is shown only on screen to help you position values; it is never
  printed in Mode B.

Each column has its own **Print A** / **Print B** button. The toolbar also has
a printer selector, a copies field (default 1), the paper size, and **Save PDF**.

Always keep the print dialog at **100 % scale**, margins **None**, and
**Background graphics on** for Mode A. See
`PRINTING_AND_CALIBRATION_GUIDE.md` for details and calibration.

## 5. All Bookings / Search Tickets

The search screen. Filters:

- **Search** (free text: bill no, party, truck, driver)
- **From / To** date
- **Truck No.**
- **Receipt No.**
- **L** and **W** serial values
- **Payment Status**, and **Include archived**

Each row shows the receipt number, L, W, date, party, truck, driver, route,
freight, commission and payment status. Row actions:

- 👁 **Open receipt** — the preview.
- 🖨 **Print Mode A** / **Print Mode B** — opens the receipt and prints that
  mode automatically. Reprinting never creates a new booking or payment, so
  repeated prints cannot duplicate anything.
- ✏ **Edit booking**.
- 🗑 **Delete (archive)** / ⟲ **Restore** when archived.

**Export CSV** exports the current result page.

## 6. Parties / Customers

Master list of senders/parties. Create, edit, archive/restore. Party history
shows their bookings and totals.

## 7. Trucks & Drivers

Master lists for trucks (number, owner, owner mobile) and drivers (name,
mobile, truck). Auto-fill on the booking form comes from here.

## 8. Payments

Record payments against bookings (Cash / UPI / Bank Transfer / Other), see
outstanding balances, delete a payment if needed. Balances and payment status
update automatically.

## 9. Reports

Date-ranged reports (daily bookings, party-wise, payments, and more) with
totals and CSV export.

## 10. Backup & Restore

- **Backup now** creates a timestamped copy in the backup folder.
- Restore validates the file first and creates a safety backup of the current
  database before replacing it.
- Automatic daily/on-exit backups can be enabled in Settings.

## 11. Settings

- **Business information** (company name, address, contact, Pan no., legacy L/W serial).
- **Receipt numbering** (prefix, next number, padding).
- **Receipt print mode** (A/B) and global Mode B offsets; link to the calibration page.
- **Paper & printing**: `Ticket (254 × 190.5 mm)` preset, margins (0 for the ticket), orientation, default printer and copies.
- **Backup** preferences.

Changes are saved with the **Save Settings** button.

## 12. Print calibration

**Settings → Receipt Print Mode → Open Calibration Page** (or
`/print-test`). Choose the printer, set X/Y offsets (mm) and scale, then
**Save**, **Reset**, or **Print Test Page**. The test sheet has rulers, text
samples and a crosshair showing where the ticket origin lands. Calibration is
saved per printer and only affects Mode B.

## 13. Where my data lives

`%APPDATA%\Transport Management\transport.db` (SQLite, WAL mode), with backups
in the configured backup folder. Copy that file (or use Backup) to move the
data to another computer.

## 14. Keyboard & UX notes

- `Ctrl`/`Shift`-free: all dialogs are mouse/keyboard accessible; Tab moves
  between fields, Enter submits the booking form.
- Destructive actions always ask for confirmation.
- Errors are shown as red toasts at the bottom of the screen.

## 15. Items to confirm with the client

- The meaning of the L/W serial boxes (previously one handwritten `15035.`).
- The `/-` suffix on TO PAY and टोटल amounts.
- Physical alignment on the actual printer (use the calibration page).
