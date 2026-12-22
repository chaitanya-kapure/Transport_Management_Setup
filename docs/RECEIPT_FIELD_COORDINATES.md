# Receipt Field Coordinates

Every coordinate in this document was measured programmatically from the
source-of-truth design PDF. Coordinates are millimetres from the **top-left of
the PDF page**, X to the right and Y downwards.

## Source of truth

- PDF: `C:\Users\chaty\Downloads\Maharashtra_Faenal_First_Design.pdf`
- Size: 2,735,943 bytes
- SHA-256: `ec3d420ffc06a195829e6287861d729aa46b3f9d28f5fb475e150b2e1064eae3`
- Page: 1 page, MediaBox 720 × 540 pt = **254 × 190.5 mm** (10 × 7.5 in),
  no rotation, CropBox/TrimBox/BleedBox/ArtBox identical, no `/UserUnit`.
- Content: one full-bleed raster `/Im14` (2002 × 1502 px Adobe CMYK JPEG)
  plus an opaque `/Im15` SMask.
- Decoding: the JPEG stores inverted CMYK; correct decode is
  `ImageChops.invert(im.convert("CMYK")).convert("RGB")`. A plain PIL
  CMYK→RGB conversion renders the page black and must never be used.

## Coordinate conversion

The raster is scaled to the whole page, so for a pixel `(px, py)`:

```
x_mm = px * 254 / 2002      y_mm = py * 190.5 / 1502
x_pt = x_mm / 25.4 * 72       y_pt = y_mm / 25.4 * 72
```

## Page size vs printed ticket artwork (important)

The PDF page is **not** the same as the printed ticket artwork: the page
contains a cyan artboard margin that is not part of the ticket.

| Region | x (mm) | y (mm) | width (mm) | height (mm) | pixels |
|---|---|---|---|---|---|
| PDF page | 0.00 | 0.00 | 254.00 | 190.50 | 2002 × 1502 |
| Printed ticket artwork | 24.74 | 9.39 | 219.36 | 171.22 | 1729 × 1350 |

Cyan margin around the artwork (not printed): left 24.74 mm, top 9.39 mm, right 9.9 mm, bottom 9.89 mm.
`scripts/make_ticket_bg.py` flattens exactly this margin to white when it
builds `src/assets/ticket-bg.jpg`, so the printed background keeps the page
geometry (origin = page top-left) without ever printing cyan.

![Reference page](figures/reference-page.png)

## Letterhead / header

| Element | x (mm) | y (mm) | x2 (mm) | y2 (mm) |
|---|---|---|---|---|
| Red header frame | 25.76 | 10.27 | 242.58 | 51.37 |
| Phone numbers (right column) | 199.32 | 10.53 | 242.71 | 23.08 |
| Red address band | 25.76 | 45.53 | 242.71 | 51.49 |
| Black text band 1 | — | 12.56 | — | 15.98 |
| Black text band 2 | — | 16.11 | — | 16.49 |
| Black text band 3 | — | 17.88 | — | 26.63 |
| Black text band 4 | — | 31.71 | — | 31.96 |
| Black text band 5 | — | 35.39 | — | 45.15 |

Address band red rows (pixels / mm): y 359–373 → 45.53–47.31 mm and
y 391–405 → 50.10–51.37 mm.

## Top-right serial column (L / W / No.)

| Element | x | y | w | h |
|---|---|---|---|---|
| L label cell | 199.44 | 23.46 | 10.28 | 7.74 |
| L value cell | 209.72 | 23.46 | 32.61 | 7.74 |
| W label cell | 199.44 | 31.58 | 10.28 | 7.74 |
| W value cell | 209.72 | 31.58 | 32.61 | 7.74 |
| printed “No.” text | 201.6 | 43.38 | 8.12 | 3.67 |
| No. value cell | 209.72 | 39.95 | 32.61 | 11.29 |

## Form rows

The value areas are bounded by the printed underlines (the value sits on
top of the line, baseline-aligned to its bottom edge).

| Row | y | x start | x end | length |
|---|---|---|---|---|
| truck | 61.13 | 39.08 | 161.89 | 122.81 |
| sender | 69 | 49.23 | 188.41 | 139.18 |
| kahanse | 68.62 | 204.27 | 240.17 | 35.9 |
| receiver | 79.27 | 47.07 | 188.41 | 141.34 |
| kahantak | 78.25 | 204.14 | 240.17 | 36.03 |
| owner | 92.21 | 57.6 | 136.39 | 78.79 |
| driver | 92.33 | 160.37 | 239.16 | 78.79 |

### दिनांक : eight date boxes (DD MM YYYY)

The artwork has no separator glyphs between the boxes (gaps contain only
border pixels), so the date is printed as eight single digits.

| # | x | y | w | h |
|---|---|---|---|---|
| 1 | 176.48 | 53.9 | 7.11 | 7.23 |
| 2 | 184.35 | 53.9 | 7.1 | 7.23 |
| 3 | 192.85 | 53.9 | 7.1 | 7.23 |
| 4 | 200.71 | 53.9 | 7.11 | 7.23 |
| 5 | 209.21 | 53.9 | 7.24 | 7.23 |
| 6 | 217.08 | 53.9 | 7.23 | 7.23 |
| 7 | 225.07 | 53.9 | 7.23 | 7.23 |
| 8 | 232.94 | 53.9 | 7.23 | 7.23 |

## Goods table

Column separators (vertical rules):

| # | x (mm) |
|---|---|
| 1 | 26.01 |
| 2 | 69.34 |
| 3 | 87.48 |
| 4 | 107.53 |
| 5 | 127.57 |
| 6 | 155.48 |
| 7 | 182 |

| Region | x | y | x2 | y2 |
|---|---|---|---|---|
| Green heading row | 26.14 | 95.63 | 181.81 | 102.35 |
| Body (one tall row, no internal horizontal lines) | 25.88 | 102.61 | 181.94 | 156.64 |

Heading labels, left to right: **माल की जात · दाग · वजन · रेट · टोटल · एडव्हांस**
(the source PDF prints `दाग`, not `नग`).

## किराया box

| Element | x | y | x2 | y2 |
|---|---|---|---|---|
| Outer box | 182.19 | 95.38 | 242.71 | 166.4 |
| Label/value divider | 196.65 | 105.27 | 197.03 | 164.88 |

Horizontal rules (row bands):

| y start | y end | rule |
|---|---|---|
| 95.38 | 97.53 | dark |
| 98.29 | 98.93 | dark |
| 99.44 | 100.2 | dark |
| 100.7 | 102.48 | dark |
| 111.36 | 111.48 | magenta |
| 119.86 | 119.98 | magenta |
| 128.35 | 128.48 | magenta |
| 136.85 | 137.1 | magenta |
| 145.48 | 145.6 | magenta |
| 156.64 | 156.76 | dark |

Row labels, top to bottom: भाड़ा · बीमा · मंडी खर्च · फोम पत्र · (blank) · एडवांस ·
टोटल. Note the original spells `एडवांस` here but `एडव्हांस` in the goods table;
both are preserved.

## Bottom band (y ≈ 156.9 – 166.4 mm)

| Element | x | y | w | h |
|---|---|---|---|---|
| Pan No. cell (fixed) | 26.14 | 156.89 | 67.87 | 9.39 |
| TO PAY label cell (fixed) | 95.28 | 156.89 | 25.88 | 9.39 |
| Pink amount cell(s) #1 | 121.29 | 156.89 | 60.52 | 9.39 |
| Pink amount cell(s) #2 | 186.25 | 156.89 | 10.4 | 9.39 |
| Pink amount cell(s) #3 | 197.03 | 156.89 | 45.55 | 9.39 |

- Pan cell: printed fixed content `Pan No. AAXPU2622F` (blue text).
- TO PAY label: printed fixed white text `TO PAY` on red.
- Pink amount cell: variable TO PAY amount.
- टोटल label (magenta) and टोटल value cell: variable total.

## Footer signature lines

Three handwritten signature rules (मालिक की सही · गवाह · वास्ते) plus the
company-name rule at the right, all around y = 177.4 – 180 mm.

| x start | x end | length | y range |
|---|---|---|---|
| 26.9 | 36.92 | 10.02 | 177.44 – 177.44 |
| 27.02 | 37.05 | 10.03 | 177.56 – 177.56 |
| 27.02 | 37.17 | 10.15 | 177.69 – 177.69 |
| 49.86 | 98.83 | 48.97 | 179.72 – 179.97 |
| 122.18 | 164.17 | 41.99 | 179.47 – 179.59 |
| 190.31 | 201.73 | 11.42 | 177.44 – 177.44 |
| 190.44 | 201.86 | 11.42 | 177.56 – 177.69 |
| 190.56 | 201.98 | 11.42 | 177.82 – 177.82 |
| 203.12 | 216.57 | 13.45 | 177.44 – 177.56 |
| 203.25 | 216.7 | 13.45 | 177.69 – 177.69 |
| 203.38 | 216.7 | 13.32 | 177.82 – 177.82 |
| 217.84 | 231.92 | 14.08 | 177.44 – 177.44 |
| 217.97 | 231.92 | 13.95 | 177.56 – 177.56 |
| 218.09 | 232.05 | 13.96 | 177.69 – 177.82 |
| 233.32 | 242.96 | 9.64 | 177.44 – 177.44 |
| 233.32 | 243.09 | 9.77 | 177.56 – 177.56 |
| 233.45 | 243.22 | 9.77 | 177.69 – 177.82 |

## Variable value boxes used by the template

These are the exact `FieldBox` constants in `src/receipt/ticketLayout.ts`
(x/y/w/h in mm from the page top-left, font size in pt):

| Constant | Prints | x | y | w | h | size | align |
|---|---|---|---|---|---|---|---|
| F_L | L serial value (top-right cream cell) | 209.72 | 23.46 | 32.61 | 7.74 | 12 | left/middle |
| F_W | W serial value (top-right cream cell) | 209.72 | 31.58 | 32.61 | 7.74 | 12 | left/middle |
| F_NO | Receipt No. (right of the printed “No.”) | 209.72 | 41 | 32.61 | 8.4 | 12 | left/middle |
| F_TRUCK | ट्रक नं. value | 39.08 | 51.7 | 122.68 | 9.25 | 10 | left/bottom |
| F_SENDER | भेजने वाले श्री value | 49.23 | 59.6 | 139.05 | 9.3 | 10 | left/bottom |
| F_LOAD_FROM | कहां से value | 204.27 | 59.3 | 35.77 | 9.2 | 10 | left/bottom |
| F_RECEIVER | पाने वाले श्री value | 47.07 | 69.7 | 141.21 | 9.4 | 10 | left/bottom |
| F_LOAD_TO | कहां तक value | 204.14 | 68.7 | 35.9 | 9.4 | 10 | left/bottom |
| F_OWNER_MOBILE | मोटार मालिक मो.नं. value | 57.6 | 81.5 | 78.66 | 10.5 | 10 | left/bottom |
| F_DRIVER_MOBILE | ड्रायवर का मो.नं. value | 160.37 | 81.5 | 78.66 | 10.5 | 10 | left/bottom |
| F_GOODS_JAT | माल की जात column | 26.14 | 104.2 | 42.88 | 50.5 | 9 | left/top |
| F_GOODS_DAG | दाग column | 69.53 | 104.2 | 17.63 | 50.5 | 9 | left/top |
| F_GOODS_WEIGHT | वजन column | 87.67 | 104.2 | 19.54 | 50.5 | 9 | left/top |
| F_GOODS_RATE | रेट column | 107.72 | 104.2 | 19.54 | 50.5 | 9 | left/top |
| F_GOODS_TOTAL | टोटल column | 127.77 | 104.2 | 27.4 | 50.5 | 9 | left/top |
| F_GOODS_ADVANCE | एडव्हांस column | 155.68 | 104.2 | 26 | 50.5 | 9 | left/top |
| F_K_FREIGHT | किराया · भाड़ा row value | 197.03 | 103 | 45.68 | 8 | 10 | right/middle |
| F_K_INSURANCE | किराया · बीमा row value | 197.03 | 111.8 | 45.68 | 7.9 | 10 | right/middle |
| F_K_MANDI | किराया · मंडी खर्च row value | 197.03 | 120.3 | 45.68 | 7.9 | 10 | right/middle |
| F_K_FOAM | किराया · फोम पत्र row value | 197.03 | 128.8 | 45.68 | 7.9 | 10 | right/middle |
| F_K_OTHER | किराया · blank/other row value | 197.03 | 137.3 | 45.68 | 8.1 | 10 | right/middle |
| F_K_ADVANCE | किराया · एडवांस row value | 197.03 | 146.4 | 45.68 | 9.4 | 10 | right/middle |
| F_TO_PAY | TO PAY pink amount cell | 121.29 | 157.01 | 60.52 | 9.39 | 12 | center/middle |
| F_TOTAL | टोटल value cell (bottom band) | 197.03 | 157.01 | 45.68 | 9.39 | 12 | right/middle |

### Date boxes

| Box | x | y | w | h |
|---|---|---|---|---|
| 1 | 176.48 | 53.9 | 7.11 | 7.23 |
| 2 | 184.35 | 53.9 | 7.1 | 7.23 |
| 3 | 192.85 | 53.9 | 7.1 | 7.23 |
| 4 | 200.71 | 53.9 | 7.11 | 7.23 |
| 5 | 209.21 | 53.9 | 7.24 | 7.23 |
| 6 | 217.08 | 53.9 | 7.23 | 7.23 |
| 7 | 225.07 | 53.9 | 7.23 | 7.23 |
| 8 | 232.94 | 53.9 | 7.23 | 7.23 |

## Fixed content (part of the artwork, never overlaid)

- Pan No. + PAN number (yellow cell)
- TO PAY label (red cell)
- किराया heading + all row labels
- goods table green heading + all column labels
- दिनांक : label, ट्रक नं. / भेजने वाले श्री / पाने वाले श्री / कहां से / कहां तक / मोटार मालिक मो.नं. / ड्रायवर का मो.नं. labels
- L / W / No. label cells
- letterhead, company name, address, phone numbers, images, watermark, footer, signature rules

## How to re-measure

```
python scripts/measure_final.py        # raw measurements (JSON on stdout)
python scripts/make_coords_doc.py      # regenerates this document
python scripts/make_ticket_bg.py       # rebuilds the background asset
```
