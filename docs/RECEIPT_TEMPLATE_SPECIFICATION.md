# Receipt Template Specification

The printed ticket is a faithful reproduction of the client's design PDF.
Nothing on the fixed part of the ticket is re-typed in HTML: the artwork itself
is the source of truth and only the variable values are overlaid.

## 1. Source of truth

| Property | Value |
|---|---|
| File | `Maharashtra_Faenal_First_Design.pdf` |
| Page size | 720 × 540 pt = **254 × 190.5 mm** = 10 × 7.5 in |
| Page count | 1 |
| Rotation / UserUnit | none / none |
| Content | one full-bleed raster `/Im14` (2002 × 1502 px, Adobe CMYK JPEG) + opaque `/Im15` SMask |
| Printed ticket artwork | 219.36 × 171.22 mm at (24.74, 9.39) mm inside the page |

The PDF page contains a **cyan artboard margin** that is not part of the
ticket. When the background asset is built the artwork is pasted onto a white
page canvas of the same size, so the cyan is never printed and the page origin
stays the coordinate origin. See `RECEIPT_FIELD_COORDINATES.md` for every
measured coordinate.

The embedded JPEG stores inverted CMYK values. The correct decode is
`ImageChops.invert(im.convert('CMYK')).convert('RGB')`; a plain PIL CMYK→RGB
conversion renders the page black.

## 2. Rendering architecture

```
src/assets/ticket-bg.jpg          <- decoded PDF artwork, cyan removed (Mode A / preview)
src/receipt/ticketLayout.ts       <- every FieldBox (x, y, w, h mm) + align/size/colour
src/receipt/ReceiptTemplate.tsx   <- <img> artwork + absolutely positioned values
```

- `.tk-stage` is the physical paper (default 254 × 190.5 mm).
- `.tk-page` is the PDF page geometry, centred inside the paper
  (`offset = (paper − 254×190.5) / 2`, exactly 0 with the default paper).
- Every value is a `.tk-f` box placed at its measured millimetre coordinate.
- The artwork and the values share the same coordinate system, so they cannot
  drift apart.

## 3. Print modes

| Mode | Screen preview | Printed output |
|---|---|---|
| **A** — complete ticket | artwork + values | artwork + values (blank paper) |
| **B** — pre-printed stationery | artwork (positioning aid) + values | **values only** — artwork hidden by `@media print` |

Mode A prints the whole page background image plus the values. Mode B prints
only the variable values at exactly the same coordinates, for use on the
client's pre-printed stationery. The preview deliberately shows the artwork in
Mode B so the operator can see where the values will land, but it is never sent
to the printer in Mode B.

## 4. Variable fields

The DB column and the printed ticket area for every changing field. `FieldBox`
constants refer to `src/receipt/ticketLayout.ts`.

| Ticket label (as printed) | DB field | What is printed | FieldBox |
|---|---|---|---|
| L | `bookings.l_value` | serial value | `F_L` |
| W | `bookings.w_value` (legacy: `settings.lw_serial`) | serial value | `F_W` |
| No. | `bookings.receipt_no` | receipt number | `F_NO` |
| ट्रक नं. | `bookings.truck_number` | truck number | `F_TRUCK` |
| दिनांक : | `bookings.booking_date` | DD MM YYYY, one digit per printed box | `F_DATE[0..7]` |
| भेजने वाले श्री | `bookings.party_name` | sender | `F_SENDER` |
| कहां से | `bookings.loading_location` | loading place | `F_LOAD_FROM` |
| पाने वाले श्री | `bookings.receiver_name` | receiver | `F_RECEIVER` |
| कहां तक | `bookings.unloading_location` | unloading place | `F_LOAD_TO` |
| मोटार मालिक मो.नं. | `bookings.truck_owner_mobile` | owner mobile | `F_OWNER_MOBILE` |
| ड्रायवर का मो.नं. | `bookings.driver_mobile` | driver mobile | `F_DRIVER_MOBILE` |
| माल की जात | `bookings.goods_description` | goods, wrapped | `F_GOODS_JAT` |
| दाग | `bookings.goods_marks` | marks | `F_GOODS_DAG` |
| वजन | `bookings.quantity` | weight | `F_GOODS_WEIGHT` |
| रेट | `bookings.rate_paise` | rate in rupees | `F_GOODS_RATE` |
| टोटल | computed `quantity × rate_paise` | goods total | `F_GOODS_TOTAL` |
| एडव्हांस | `bookings.paid_paise` | amount paid | `F_GOODS_ADVANCE` |
| भाड़ा | `bookings.freight_paise` | freight | `F_K_FREIGHT` |
| बीमा | `bookings.insurance_paise` | insurance | `F_K_INSURANCE` |
| मंडी खर्च | `bookings.mandi_charges_paise` | mandi charge | `F_K_MANDI` |
| फोम पत्र | `bookings.foam_charges_paise` | foam sheet charge | `F_K_FOAM` |
| (blank row) | `bookings.other_charges_paise` | legacy other charge | `F_K_OTHER` |
| एडवांस | `bookings.paid_paise` | amount paid | `F_K_ADVANCE` |
| टोटल (last किराया row) | `bookings.total_payable_paise` | total | `F_TOTAL` |
| TO PAY (pink cell) | `bookings.balance_paise` | outstanding | `F_TO_PAY` |
| टोटल (bottom band) | `bookings.total_payable_paise` | total | `F_TOTAL` |

Zero amounts print as an empty cell (like the handwritten original); freight
and totals always print.

### Hindi labels are preserved exactly

- Goods heading: `माल की जात · दाग · वजन · रेट · टोटल · एडव्हांस`
- किराया rows: `भाड़ा · बीमा · मंडी खर्च · फोम पत्र · (blank) · एडवांस · टोटल`
- The original spells `एडव्हांस` in the goods table but `एडवांस` in the किराया
  box; both spellings are kept exactly as printed.
- The PDF prints `दाग` (the word `नग` used in some earlier notes is wrong).
- Form labels: `ट्रक नं.`, `दिनांक :`, `कहां से`, `कहां तक`, `मोटार मालिक मो.नं.`,
  `ड्रायवर का मो.नं.`, `भेजने वाले श्री`, `पाने वाले श्री`.

## 5. Fixed content

Everything else comes from the artwork and is never overlaid or re-typed:
letterhead (religious line, court line, company names, tagline, address band,
phone numbers, images), the L/W/No. label cells, all form labels, the goods
table headings and rules, the किराया heading and row labels, the Pan No. cell
with `AAXPU2622F`, the red `TO PAY` label, the footer signature rules and the
`वास्ते :` company line, the watermark and the `लुज केला` art.

## 6. Typography and ink

| Element | Size | Ink |
|---|---|---|
| L / W / No. | 12 pt bold | near-black `#101010` |
| Date digits | 9.5 pt bold | near-black |
| Form values | 10 pt | blue `#1018e0` (matches the original's blue entries) |
| Goods columns | 9 pt | near-black |
| किराया rows | 10 pt, right aligned | near-black |
| TO PAY | 12 pt bold, centred | blue |
| टोटल | 12 pt bold, right | magenta |

Font stack: `Nirmala UI`, `Noto Sans Devanagari`, `Mangal`, `Segoe UI`.

## 7. Amount formatting

Amounts are printed in plain rupees (no ₹ symbol, no thousands grouping), with
paise shown only when non-zero (`15000` / `15000.50`). `TO PAY` and `टोटल` keep
the `/-` suffix used by the previous release (`72120/-`). The reference PDF has
no filled amounts, so the suffix is a client-confirmation item (see §9).

## 8. Calibration

Mode B position = measured coordinate + calibration:

```
final_x = original_x + offset_x_mm
final_y = original_y + offset_y_mm
final   = base_paper_offset + calibration      (scale applied around the page origin)
```

Calibration is stored per printer (`settings.calib_map`, JSON keyed by printer
name) with the global `overlay_offset_x_mm` / `overlay_offset_y_mm` /
`overlay_scale_pct` as fallback. It applies to Mode B only: in Mode A the
artwork and the values are one unit, so shifting one without the other would
misalign them. See `PRINTING_AND_CALIBRATION_GUIDE.md`.

## 9. Known ambiguities (client confirmation)

1. The meaning of the L and W serial boxes (historically one handwritten
   `15035.` value; now per-ticket L and W fields, W falls back to the legacy
   setting).
2. The religious line and other decorative letterhead text are part of the
   artwork, so they are reproduced pixel-exactly and need no transcription.
3. The `/-` suffix on TO PAY and टोटल amounts.
4. Physical alignment on the client's printer cannot be verified from software;
   use the calibration page.

## 10. Verification

- `docs/figures/mode-b-overlay-verification.png` — the actual Mode B print
  output multiplied over the artwork; every value sits in its intended cell.
- `scripts/verify_pdfs.py` — checks page size (254 × 190.5 mm), that Mode A
  contains the artwork image and Mode B does not, and that every text span lies
  inside its measured FieldBox.
- `docs/FINAL_TEST_REPORT.md` for the full evidence.
