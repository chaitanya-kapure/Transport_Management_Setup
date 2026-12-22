import React from 'react';
import type { Booking, Settings } from '../shared/types';
import ticketBg from '../assets/ticket-bg.jpg';
import {
  ART_H_MM,
  ART_W_MM,
  DATE_BOX_H,
  DATE_BOX_Y,
  F_DRIVER_MOBILE,
  F_DATE,
  F_GOODS_ADVANCE,
  F_GOODS_DAG,
  F_GOODS_JAT,
  F_GOODS_RATE,
  F_GOODS_TOTAL,
  F_GOODS_WEIGHT,
  F_K_ADVANCE,
  F_K_FOAM,
  F_K_FREIGHT,
  F_K_INSURANCE,
  F_K_MANDI,
  F_K_OTHER,
  F_LOAD_FROM,
  F_LOAD_TO,
  F_L,
  F_NO,
  F_OWNER_MOBILE,
  F_RECEIVER,
  F_SENDER,
  F_TO_PAY,
  F_TOTAL,
  F_TRUCK,
  F_W,
  PAGE_H_MM,
  PAGE_W_MM,
  type FieldBox,
} from './ticketLayout';

/**
 * The client's original Maharashtra Haryana Transport Service ticket, rendered
 * straight from the supplied design PDF:
 *
 *   Maharashtra_Faenal_First_Design.pdf  (720 x 540 pt = 254 x 190.5 mm)
 *   └─ full-page raster decoded by scripts/make_ticket_bg.py
 *        -> src/assets/ticket-bg.jpg  (cyan artboard margin removed)
 *
 * Every changing value is placed at its measured millimetre coordinate from
 * src/receipt/ticketLayout.ts, so the artwork and the values can never drift
 * apart. The fixed Hindi/English labels, colours, borders, images and footer
 * come from the artwork itself and are never re-typed in HTML.
 *
 * Modes
 *   'A' — complete ticket: original artwork + values (printable on blank paper)
 *   'B' — pre-printed stationery: values only. The artwork is shown on screen as
 *         a positioning aid and is hidden by @media print, so nothing but the
 *         variable values reaches the printer.
 *
 * Amounts keep the original's plain-rupee style (no ₹, no grouping), with the
 * "/-" suffix on TO PAY and टोटल exactly as the previous release printed them.
 */
export default function ReceiptTemplate({
  booking,
  settings,
  mode,
  calib,
  paperWidthMm,
  paperHeightMm,
}: {
  booking: Booking;
  settings: Settings;
  /** overrides settings.print_mode when given */
  mode?: 'A' | 'B';
  /** printer-specific Mode B calibration (mm offsets, scale in %); falls back to the global settings */
  calib?: { x: number; y: number; scale: number };
  /** effective paper size (orientation already folded in) */
  paperWidthMm?: number;
  paperHeightMm?: number;
}) {
  const resolved: 'A' | 'B' =
    mode ?? (settings.print_mode === 'overlay' ? 'B' : 'A');
  const overlay = resolved === 'B';

  const c = calib ?? {
    x: settings.overlay_offset_x_mm || 0,
    y: settings.overlay_offset_y_mm || 0,
    scale: Math.min(200, Math.max(50, settings.overlay_scale_pct || 100)),
  };

  const paperW = paperWidthMm ?? settings.paper_width_mm;
  const paperH = paperHeightMm ?? settings.paper_height_mm;
  // The 254 x 190.5 mm ticket page is centred inside the configured paper.
  // With the default paper the offset is exactly 0, so measured coordinates
  // map 1:1 onto the sheet.
  const offX = (paperW - PAGE_W_MM) / 2;
  const offY = (paperH - PAGE_H_MM) / 2;
  const tx = overlay ? offX + c.x : offX;
  const ty = overlay ? offY + c.y : offY;
  // calib.scale is a percentage (100 = 100%), CSS scale is a factor.
  const scale = overlay ? c.scale / 100 : 1;

  const amt = (paise: number) => {
    const r = paise / 100;
    return Number.isInteger(r) ? String(r) : r.toFixed(2);
  };

  const goodsTotal =
    booking.quantity && booking.rate_paise > 0
      ? amt(Math.round(Number(booking.quantity) * booking.rate_paise) || 0)
      : '';

  // 2026-11-03 -> ['2','0','2','6' ...] laid out as DD MM YYYY in the eight
  // measured boxes (the artwork contains no separator glyphs between them).
  const [yy, mm, dd] = (booking.booking_date || '').split('-');
  const dateDigits =
    yy?.length === 4 && mm?.length === 2 && dd?.length === 2
      ? [dd[0], dd[1], mm[0], mm[1], yy[0], yy[1], yy[2], yy[3]]
      : ['', '', '', '', '', '', '', ''];

  // Legacy rows (created before schema v3) have an empty w_value — keep the
  // old global serial so nothing that used to print disappears.
  const wValue = booking.w_value?.trim() || settings.lw_serial || '';

  return (
    <div
      className="tk-stage receipt-paper"
      style={{ width: `${paperW}mm`, height: `${paperH}mm` }}
    >
      <div
        className="tk-page"
        style={{
          left: 0,
          top: 0,
          width: `${PAGE_W_MM}mm`,
          height: `${PAGE_H_MM}mm`,
          transform: `translate(${tx}mm, ${ty}mm) scale(${scale})`,
        }}
      >
        {/* Original artwork — the single source of truth for all fixed content */}
        <img
          className={`tk-bg${overlay ? ' tk-bg--preview' : ''}`}
          src={ticketBg}
          alt=""
          draggable={false}
        />

        {/* ---------- Top-right serial boxes ---------- */}
        <Val b={F_L}>{booking.l_value || ''}</Val>
        <Val b={F_W}>{wValue}</Val>
        <Val b={F_NO}>{booking.receipt_no}</Val>

        {/* ---------- Form rows ---------- */}
        <Val b={F_TRUCK}>{booking.truck_number}</Val>
        {dateDigits.map((d, i) => (
          <Val key={`d${i}`} b={F_DATE[i]}>
            {d}
          </Val>
        ))}
        <Val b={F_SENDER}>{booking.party_name}</Val>
        <Val b={F_LOAD_FROM}>{booking.loading_location}</Val>
        <Val b={F_RECEIVER}>{booking.receiver_name}</Val>
        <Val b={F_LOAD_TO}>{booking.unloading_location}</Val>
        <Val b={F_OWNER_MOBILE}>{booking.truck_owner_mobile}</Val>
        <Val b={F_DRIVER_MOBILE}>{booking.driver_mobile}</Val>

        {/* ---------- Goods table (one tall body row) ---------- */}
        <Val b={F_GOODS_JAT}>{booking.goods_description}</Val>
        <Val b={F_GOODS_DAG}>{booking.goods_marks}</Val>
        <Val b={F_GOODS_WEIGHT}>{booking.quantity}</Val>
        <Val b={F_GOODS_RATE}>{booking.rate_paise > 0 ? amt(booking.rate_paise) : ''}</Val>
        <Val b={F_GOODS_TOTAL}>{goodsTotal}</Val>
        <Val b={F_GOODS_ADVANCE}>{booking.paid_paise > 0 ? amt(booking.paid_paise) : ''}</Val>

        {/* ---------- किराया box ---------- */}
        <Val b={F_K_FREIGHT}>{amt(booking.freight_paise)}</Val>
        <Val b={F_K_INSURANCE}>{booking.insurance_paise > 0 ? amt(booking.insurance_paise) : ''}</Val>
        <Val b={F_K_MANDI}>{booking.mandi_charges_paise > 0 ? amt(booking.mandi_charges_paise) : ''}</Val>
        <Val b={F_K_FOAM}>{booking.foam_charges_paise > 0 ? amt(booking.foam_charges_paise) : ''}</Val>
        <Val b={F_K_OTHER}>{booking.other_charges_paise > 0 ? amt(booking.other_charges_paise) : ''}</Val>
        <Val b={F_K_ADVANCE}>{booking.paid_paise > 0 ? amt(booking.paid_paise) : ''}</Val>

        {/* ---------- Bottom band ---------- */}
        <Val b={F_TO_PAY}>{booking.balance_paise > 0 ? `${amt(booking.balance_paise)}/-` : ''}</Val>
        <Val b={F_TOTAL}>{`${amt(booking.total_payable_paise)}/-`}</Val>
      </div>
    </div>
  );
}

/** Absolutely-positioned variable value at its measured coordinate. */
function Val({ b, children }: { b: FieldBox; children: React.ReactNode }) {
  const {
    x,
    y,
    w,
    h,
    align = 'left',
    valign = 'middle',
    size,
    weight = 400,
    color = '#101010',
    padX = 0,
    padY = 0,
    wrap = false,
  } = b;

  return (
    <div
      className={`tk-f ${wrap ? 'tk-f--wrap' : 'tk-f--once'}`}
      style={{
        left: `${x}mm`,
        top: `${y}mm`,
        width: `${w}mm`,
        height: `${h}mm`,
        paddingLeft: `${padX}mm`,
        paddingRight: `${padX}mm`,
        paddingTop: `${padY}mm`,
        paddingBottom: `${padY}mm`,
        fontSize: `${size}pt`,
        fontWeight: weight,
        color,
        justifyContent: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
        alignItems: valign === 'top' ? 'flex-start' : valign === 'bottom' ? 'flex-end' : 'center',
      }}
    >
      <span style={{ maxWidth: '100%', minWidth: 0, overflow: 'hidden' }}>{children}</span>
    </div>
  );
}

/** Re-exported so pages can reason about the artwork without importing PIL. */
export const TICKET_ARTWORK = { x: 24.74, y: 9.39, w: ART_W_MM, h: ART_H_MM };
export const DATE_BOX_GEOMETRY = { y: DATE_BOX_Y, h: DATE_BOX_H };
