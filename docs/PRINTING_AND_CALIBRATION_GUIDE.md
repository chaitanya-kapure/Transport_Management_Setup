# Printing & Calibration Guide

## 1. Paper

The ticket is designed for **254 × 190.5 mm** paper (10 × 7.5 in) with **zero
margins**:

- The default in the app is already 254 × 190.5 mm with 0 mm margins.
- If you use a different sheet, set it in **Settings → Paper & Printing**
  (`Ticket (254 × 190.5 mm)` preset) or enter a custom size. The ticket page is
  centred on the paper, so the paper must be at least as large as 254 × 190.5 mm
  or content will be clipped.
- Set the same custom paper size in the **printer driver** (Windows: Printers &
  scanners → your printer → Printing preferences → Page size). A driver that
  only knows A4 will scale or clip the output.

Never print on A4 with "fit to page": that scales the ticket and destroys the
alignment.

## 2. App settings

| Setting | Recommended value | Where |
|---|---|---|
| Paper size | Ticket (254 × 190.5 mm) | Settings → Paper & Printing |
| Margins | 0 / 0 / 0 / 0 | Settings → Paper & Printing |
| Landscape | off (the ticket is already 254 wide × 190.5 high) | Settings → Paper & Printing |
| Default printer | the receipt printer | Settings → Paper & Printing |
| Copies | 1 | Settings or the preview screen |
| Print mode | A for blank paper, B for pre-printed stationery | Settings → Receipt Print Mode |

## 3. The two print modes

- **Mode A — complete ticket.** Prints the original artwork plus the values.
  Use it with blank paper. In the print dialog keep **Background graphics**
  enabled, otherwise the artwork is omitted.
- **Mode B — values only.** Prints only the variable values at the same
  coordinates, for the client's pre-printed stationery. The screen preview
  still shows the artwork so you can see where the values land, but it is
  hidden from the actual print output.

The receipt preview screen shows both modes side by side; each has its own
Print button. Printing one mode automatically suppresses the other.

## 4. Always print at 100 %

In the print dialog:

1. **Scale: 100 %** (or "Actual size") — never "Fit to page".
2. **Margins: None** (the layout already contains its own spacing).
3. **Background graphics: on** (Mode A).
4. Select the correct printer and paper.

The app never passes a scale factor, so Electron's default 100 % is used.

## 5. Calibration (Mode B)

Open **Settings → Receipt Print Mode → Open Calibration Page** (route
`/print-test`).

The calibration page prints:

- a border with corner markers,
- a 1 cm ruler,
- text samples at 8/10/12/14 pt plus Hindi samples,
- a **Mode B origin crosshair**: the ticket artwork origin (24.74, 9.39 mm)
  moved by the current offsets, with the values printed next to it.

Workflow:

1. Select the printer you will use for tickets.
2. Print the test page.
3. Measure the crosshair. The printed formula is:

   ```
   final position = original PDF coordinate + calibration offset
   ```

   Example: the crosshair should be at 24.74 mm from the left; if it prints at
   22.7 mm, set **X offset = +2.0 mm**.
4. Enter X and Y offsets (0.1 mm steps, −30 … +30 mm) and optional scale
   (50–200 %), press **Save**.
5. Print a real ticket in Mode B on the pre-printed stationery and check.
6. **Reset** clears the saved calibration for the selected printer.

### Per-printer storage

Calibration is saved per printer in `settings.calib_map` (JSON keyed by the
printer's system name). Selecting another printer loads its own values. With
"System default" selected, Save writes the global offsets
(`overlay_offset_x_mm`, `overlay_offset_y_mm`, `overlay_scale_pct`), which apply
to every printer without a specific entry.

### Scope

Calibration applies to **Mode B only**. In Mode A the artwork and the values
are printed together as one image, so shifting the values alone would
misalign them from the artwork.

## 6. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Artwork missing in Mode A | "Background graphics" is off in the print dialog |
| Everything scaled or cut at the edges | Print dialog is using "Fit to page", or the printer driver paper is A4 |
| Ticket shifted right/left/up/down in Mode B | Adjust X/Y offsets on the calibration page |
| Values slightly larger/smaller than the stationery in Mode B | Use the scale field (50–200 %), then re-check X/Y |
| Printed on two pages | Paper in the driver is smaller than 254 × 190.5 mm |
| Nothing prints | Check the printer is online; the app reports Electron's real failure reason |
| Values land in the wrong cells | Paper/driver size or scale is wrong; reset calibration and start from 0/0/100 |
| Mode B prints the artwork | You printed Mode A; use the Print B button |

## 7. What is verified

Screen layout, the generated PDFs (page size, Mode A contains the artwork,
Mode B does not, every value inside its measured box) and the app's print
plumbing are verified. **Physical alignment on a real printer is not verified
in this environment** (no printer attached) and must be confirmed with the
calibration page.
