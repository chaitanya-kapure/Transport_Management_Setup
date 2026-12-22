/**
 * Verified coordinate map for the Maharashtra Haryana Transport Service ticket.
 *
 * SOURCE OF TRUTH
 *   C:/Users/chaty/Downloads/Maharashtra_Faenal_First_Design.pdf
 *   MediaBox 720 x 540 pt = 254.000 x 190.500 mm (10.000 x 7.500 in), no rotation,
 *   Crop/Trim/Bleed/Art boxes identical.
 *   The page holds one full-bleed raster (/Im14, 2002 x 1502 px Adobe CMYK JPEG)
 *   scaled to the whole page. px -> mm:  x * 254 / 2002 ,  y * 190.5 / 1502.
 *
 * COORDINATE SYSTEM
 *   Origin = TOP-LEFT OF THE PDF PAGE. X grows right, Y grows down, unit = mm.
 *   Every box below was measured programmatically from that raster
 *   (scripts/measure_final.py) and is reproduced in
 *   docs/RECEIPT_FIELD_COORDINATES.md — do not change a number here without
 *   re-running the measurement script.
 *
 * The visible ticket artwork sits at (24.74, 9.39) mm and is 219.36 x 171.22 mm;
 * the surrounding cyan artboard margin is NOT printed (see scripts/make_ticket_bg.py).
 */

/** Verified PDF page width in mm. */
export const PAGE_W_MM = 254;
/** Verified PDF page height in mm. */
export const PAGE_H_MM = 190.5;

/** Left edge of the printed ticket artwork inside the page (mm). */
export const ART_X_MM = 24.74;
/** Top edge of the printed ticket artwork inside the page (mm). */
export const ART_Y_MM = 9.39;
/** Printed ticket artwork width (mm). */
export const ART_W_MM = 219.36;
/** Printed ticket artwork height (mm). */
export const ART_H_MM = 171.22;

export type Align = 'left' | 'center' | 'right';
export type Valign = 'top' | 'middle' | 'bottom';

/**
 * A variable-value writing area.
 * `x, y, w, h` are relative to the page top-left, in millimetres.
 */
export interface FieldBox {
  /** left edge (mm) */
  x: number;
  /** top edge (mm) */
  y: number;
  /** width (mm) */
  w: number;
  /** height (mm) */
  h: number;
  /** horizontal alignment of the value inside the box */
  align?: Align;
  /** vertical alignment of the value inside the box */
  valign?: Valign;
  /** font size in pt */
  size: number;
  /** font weight */
  weight?: 400 | 700;
  /** ink colour (must match the original artwork's handwritten ink) */
  color?: string;
  /** left/right inset in mm (padding inside the box) */
  padX?: number;
  /** top/bottom inset in mm */
  padY?: number;
  /** allow the value to wrap onto several lines */
  wrap?: boolean;
}

const INK = '#101010';
const BLUE = '#1018e0';

/* ------------------------------------------------------------------ */
/* 1. Top-right serial boxes: L / W / No.                              */
/* ------------------------------------------------------------------ */

/** Value cell of the blue "L" label (cream cell). */
export const F_L: FieldBox = { x: 209.72, y: 23.46, w: 32.61, h: 7.74, size: 12, weight: 700, align: 'left', valign: 'middle', padX: 1.2, color: INK };
/** Value cell of the blue "W" label (cream cell). */
export const F_W: FieldBox = { x: 209.72, y: 31.58, w: 32.61, h: 7.74, size: 12, weight: 700, align: 'left', valign: 'middle', padX: 1.2, color: INK };
/** Receipt number, right of the printed "No." text in the light-green box. */
export const F_NO: FieldBox = { x: 209.72, y: 41.0, w: 32.61, h: 8.4, size: 12, weight: 700, align: 'left', valign: 'middle', padX: 0.6, color: INK };

/* ------------------------------------------------------------------ */
/* 2. Form rows (value sits directly on top of the printed underline)  */
/* ------------------------------------------------------------------ */

/** ट्रक नं. — underline y = 61.13 mm, x 39.08 … 161.76 mm */
export const F_TRUCK: FieldBox = { x: 39.08, y: 51.7, w: 122.68, h: 9.25, size: 10, align: 'left', valign: 'bottom', color: BLUE };

/** दिनांक : eight separate boxes, y 53.90 … 61.13 mm (measured individually) */
export const DATE_BOX_Y = 53.9;
export const DATE_BOX_H = 7.23;
export const F_DATE: FieldBox[] = [
  { x: 176.48, y: DATE_BOX_Y, w: 7.11, h: DATE_BOX_H, size: 9.5, weight: 700, align: 'center', valign: 'middle', color: INK },
  { x: 184.35, y: DATE_BOX_Y, w: 7.1, h: DATE_BOX_H, size: 9.5, weight: 700, align: 'center', valign: 'middle', color: INK },
  { x: 192.85, y: DATE_BOX_Y, w: 7.1, h: DATE_BOX_H, size: 9.5, weight: 700, align: 'center', valign: 'middle', color: INK },
  { x: 200.71, y: DATE_BOX_Y, w: 7.11, h: DATE_BOX_H, size: 9.5, weight: 700, align: 'center', valign: 'middle', color: INK },
  { x: 209.21, y: DATE_BOX_Y, w: 7.24, h: DATE_BOX_H, size: 9.5, weight: 700, align: 'center', valign: 'middle', color: INK },
  { x: 217.08, y: DATE_BOX_Y, w: 7.23, h: DATE_BOX_H, size: 9.5, weight: 700, align: 'center', valign: 'middle', color: INK },
  { x: 225.07, y: DATE_BOX_Y, w: 7.23, h: DATE_BOX_H, size: 9.5, weight: 700, align: 'center', valign: 'middle', color: INK },
  { x: 232.94, y: DATE_BOX_Y, w: 7.23, h: DATE_BOX_H, size: 9.5, weight: 700, align: 'center', valign: 'middle', color: INK },
];

/** भेजने वाले श्री — underline y = 69.00 mm, x 49.23 … 188.28 mm */
export const F_SENDER: FieldBox = { x: 49.23, y: 59.6, w: 139.05, h: 9.3, size: 10, align: 'left', valign: 'bottom', color: BLUE };
/** कहां से — underline y = 68.62 mm, x 204.27 … 240.04 mm */
export const F_LOAD_FROM: FieldBox = { x: 204.27, y: 59.3, w: 35.77, h: 9.2, size: 10, align: 'left', valign: 'bottom', color: BLUE };
/** पाने वाले श्री — underline y = 79.27 mm, x 47.07 … 188.28 mm */
export const F_RECEIVER: FieldBox = { x: 47.07, y: 69.7, w: 141.21, h: 9.4, size: 10, align: 'left', valign: 'bottom', color: BLUE };
/** कहां तक — underline y = 78.25 mm, x 204.14 … 240.04 mm */
export const F_LOAD_TO: FieldBox = { x: 204.14, y: 68.7, w: 35.9, h: 9.4, size: 10, align: 'left', valign: 'bottom', color: BLUE };
/** मोटार मालिक मो.नं. — underline y = 92.21 mm, x 57.60 … 136.26 mm */
export const F_OWNER_MOBILE: FieldBox = { x: 57.6, y: 81.5, w: 78.66, h: 10.5, size: 10, align: 'left', valign: 'bottom', color: BLUE };
/** ड्रायवर का मो.नं. — underline y = 92.21 mm, x 160.37 … 239.03 mm */
export const F_DRIVER_MOBILE: FieldBox = { x: 160.37, y: 81.5, w: 78.66, h: 10.5, size: 10, align: 'left', valign: 'bottom', color: BLUE };

/* ------------------------------------------------------------------ */
/* 3. Goods table — one tall body row: y 102.61 … 156.64 mm            */
/* ------------------------------------------------------------------ */

const GOODS_Y = 104.2;
const GOODS_H = 50.5;

/** माल की जात column (x 26.14 … 69.02 mm) */
export const F_GOODS_JAT: FieldBox = { x: 26.14, y: GOODS_Y, w: 42.88, h: GOODS_H, size: 9, align: 'left', valign: 'top', padX: 1, padY: 0.6, color: INK, wrap: true };
/** दाग column (x 69.53 … 87.16 mm) */
export const F_GOODS_DAG: FieldBox = { x: 69.53, y: GOODS_Y, w: 17.63, h: GOODS_H, size: 9, align: 'left', valign: 'top', padX: 0.8, padY: 0.6, color: INK, wrap: true };
/** वजन column (x 87.67 … 107.21 mm) */
export const F_GOODS_WEIGHT: FieldBox = { x: 87.67, y: GOODS_Y, w: 19.54, h: GOODS_H, size: 9, align: 'left', valign: 'top', padX: 0.8, padY: 0.6, color: INK, wrap: true };
/** रेट column (x 107.72 … 127.26 mm) */
export const F_GOODS_RATE: FieldBox = { x: 107.72, y: GOODS_Y, w: 19.54, h: GOODS_H, size: 9, align: 'left', valign: 'top', padX: 0.8, padY: 0.6, color: INK, wrap: true };
/** टोटल column (x 127.77 … 155.17 mm) */
export const F_GOODS_TOTAL: FieldBox = { x: 127.77, y: GOODS_Y, w: 27.4, h: GOODS_H, size: 9, align: 'left', valign: 'top', padX: 0.8, padY: 0.6, color: INK, wrap: true };
/** एडव्हांस column (x 155.68 … 181.68 mm) — note the original spelling एडव्हांस */
export const F_GOODS_ADVANCE: FieldBox = { x: 155.68, y: GOODS_Y, w: 26.0, h: GOODS_H, size: 9, align: 'left', valign: 'top', padX: 0.8, padY: 0.6, color: INK, wrap: true };

/* ------------------------------------------------------------------ */
/* 4. किराया box — value column x 197.03 … 242.71 mm                   */
/* ------------------------------------------------------------------ */

const K_X = 197.03;
const K_W = 45.68;

/** भाड़ा row  y 102.61 … 111.44 mm */
export const F_K_FREIGHT: FieldBox = { x: K_X, y: 103.0, w: K_W, h: 8.0, size: 10, align: 'right', valign: 'middle', padX: 1.2, color: INK };
/** बीमा row  y 111.57 … 119.94 mm */
export const F_K_INSURANCE: FieldBox = { x: K_X, y: 111.8, w: K_W, h: 7.9, size: 10, align: 'right', valign: 'middle', padX: 1.2, color: INK };
/** मंडी खर्च row  y 120.06 … 128.44 mm */
export const F_K_MANDI: FieldBox = { x: K_X, y: 120.3, w: K_W, h: 7.9, size: 10, align: 'right', valign: 'middle', padX: 1.2, color: INK };
/** फोम पत्र row  y 128.57 … 136.94 mm */
export const F_K_FOAM: FieldBox = { x: K_X, y: 128.8, w: K_W, h: 7.9, size: 10, align: 'right', valign: 'middle', padX: 1.2, color: INK };
/** the original's blank / "other charge" row  y 137.06 … 145.61 mm */
export const F_K_OTHER: FieldBox = { x: K_X, y: 137.3, w: K_W, h: 8.1, size: 10, align: 'right', valign: 'middle', padX: 1.2, color: INK };
/** एडवांस row  y 145.74 … 156.51 mm — note the original spelling एडवांस (no व्ह) */
export const F_K_ADVANCE: FieldBox = { x: K_X, y: 146.4, w: K_W, h: 9.4, size: 10, align: 'right', valign: 'middle', padX: 1.2, color: INK };

/* ------------------------------------------------------------------ */
/* 5. Bottom band: TO PAY amount + टोटल value                          */
/* ------------------------------------------------------------------ */

/** TO PAY amount cell — pink cell x 121.29 … 181.81 mm, y 157.01 … 166.40 mm */
export const F_TO_PAY: FieldBox = { x: 121.29, y: 157.01, w: 60.52, h: 9.39, size: 12, weight: 700, align: 'center', valign: 'middle', color: '#1018e0' };
/** टोटल value cell — x 197.03 … 242.71 mm, y 157.01 … 166.40 mm (last किराया row) */
export const F_TOTAL: FieldBox = { x: K_X, y: 157.01, w: K_W, h: 9.39, size: 12, weight: 700, align: 'right', valign: 'middle', padX: 1.2, color: '#e01090' };

/** Fixed (non-variable) contents that live in the artwork and are never overlaid. */
export const FIXED_CONTENT = [
  'Pan No. + PAN number (yellow cell)',
  'TO PAY label (red cell)',
  'किराया heading + all row labels',
  'goods table green heading + all column labels',
  'दिनांक : label, ट्रक नं. / भेजने वाले श्री / पाने वाले श्री / कहां से / कहां तक / मोटार मालिक मो.नं. / ड्रायवर का मो.नं. labels',
  'L / W / No. label cells',
  'letterhead, company name, address, phone numbers, images, watermark, footer, signature rules',
] as const;
