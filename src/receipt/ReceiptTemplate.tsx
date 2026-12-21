import React from 'react';
import type { Booking, Settings } from '../shared/types';
import ganeshaImg from '../assets/ganesha.png';
import truckImg from '../assets/truck.png';
import flowersImg from '../assets/flowers.png';

/**
 * Exact replica of the client's original Maharashtra Haryana Transport Co.
 * handwritten-format ticket (photograph supplied by the client, Dec 2026).
 *
 * Layout (top → bottom), matching the reference photograph:
 *  - Blue frame + cream paper
 *  - Letterhead: religious line, "(रैवर न्यायालय के अन्तर्गत)", Ganesha + truck photos,
 *    yellow Hindi company name, indigo pill tagline, English name + tagline,
 *    WhatsApp numbers, L/W/No. box, red address band
 *  - 4 form rows: ट्रक नं. / दिनांक boxes, भेजने वाले श्री / कहां से,
 *    पाने वाले श्री / कहां तक, मोटार मालिक मो.नं. / ड्राइवर का मो.नं.
 *  - Goods table (green headers: माल की जात | दाग | वजन | रेट | टोटल | एडवांस)
 *    with diagonal watermark + लुज केला flower art, plus red किराया box
 *    (भाड़ा / बीमा / मंडी खर्च / फोम पत्र / blank / एडवांस / टोटल)
 *  - Yellow "Pan No." band + red "TO PAY" + amount
 *  - Footer: मालिक की सही / गवाह / बाकी : <company> + vertical printer mark
 *
 * Print modes (Settings → Receipt & Print):
 *  - Mode A 'full'   : complete ticket (all fixed text printed)
 *  - Mode B 'overlay': fixed text/borders/backgrounds hidden (class .fx kept for
 *    layout), only variable values printed, shifted by overlay_offset_x/y_mm and
 *    scaled by overlay_scale_pct — for the client's pre-printed stationery.
 *
 * Amounts are printed exactly like the original: plain rupees, no ₹, no
 * grouping (e.g. "69120"), "/-" suffix on TO PAY and टोटल.
 */
export default function ReceiptTemplate({
  booking,
  settings,
}: {
  booking: Booking;
  settings: Settings;
}) {
  const overlay = settings.print_mode === 'overlay';
  const scale = Math.min(200, Math.max(50, settings.overlay_scale_pct || 100)) / 100;
  const dx = settings.overlay_offset_x_mm || 0;
  const dy = settings.overlay_offset_y_mm || 0;

  const amt = (paise: number) => {
    const r = paise / 100;
    return Number.isInteger(r) ? String(r) : r.toFixed(2);
  };
  const total = booking.total_payable_paise;
  const toPay = booking.balance_paise; // balance = what remains "TO PAY"

  // 2026-11-03 → 0 3 1 1 2 0 2 6 (DD MM YYYY boxes, as on the original)
  const [y, m, d] = (booking.booking_date || '').split('-');
  const dateCells =
    y && m && d ? [...d, ...m, ...y].slice(0, 8) : ['','','','','','','',''];

  const phoneLines = (settings.business_contact || '')
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div
      className={`receipt-paper ticket${overlay ? ' overlay-mode' : ''}`}
      style={{
        width: `${settings.paper_width_mm}mm`,
        minHeight: `${settings.paper_height_mm}mm`,
        boxSizing: 'border-box',
        padding: `${settings.margin_top_mm}mm ${settings.margin_right_mm}mm ${settings.margin_bottom_mm}mm ${settings.margin_left_mm}mm`,
        fontSize: '8.6pt',
        lineHeight: 1.25,
        color: '#000',
        transform: overlay ? `translate(${dx}mm, ${dy}mm) scale(${scale})` : undefined,
        transformOrigin: 'top left',
      }}
    >
      <div className="ticket-inner">
        {/* ================= LETTERHEAD ================= */}
        <div className="th-head fx-block">
          <div className="th-top">
            <span className="th-jai">॥ जय माँ भन मोरीवाली की जय ॥</span>
            <span className="th-court">(रैवर न्यायालय के अन्तर्गत )</span>
          </div>

          <div className="th-main">
            <div className="th-art">
              <img src={ganeshaImg} alt="" className="th-ganesha" />
              <img src={truckImg} alt="" className="th-truck" />
            </div>

            <div className="th-center">
              <div className="th-name-hi">{settings.business_name}</div>
              <div className="th-pill">ट्रांसपोर्ट कॉन्ट्रैक्टर्स एवं कमिशन एजेन्ट</div>
              <div className="th-name-en">{settings.business_name_en}</div>
              <div className="th-tag-en">Transport Contratcers And Commision Agent</div>
            </div>

            <div className="th-right">
              <div className="th-phones">
                {phoneLines.map((p) => (
                  <div key={p}>{p}</div>
                ))}
              </div>
              <table className="th-lwno">
                <tbody>
                  <tr>
                    <td className="lw-k">L</td>
                    <td className="lw-v">{/* blank on original */}</td>
                  </tr>
                  <tr>
                    <td className="lw-k">W</td>
                    <td className="lw-v lw-hand">{settings.lw_serial}</td>
                  </tr>
                  <tr>
                    <td className="lw-k lw-no">No.</td>
                    <td className="lw-v lw-hand lw-receipt">{booking.receipt_no}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="th-address">{settings.business_address}</div>
        </div>

        {/* ================= FORM ROWS ================= */}
        <div className="tk-rows">
          <div className="tk-row">
            <span className="tk-lbl">ट्रक नं.</span>
            <span className="tk-line">{booking.truck_number}</span>
            <span className="tk-lbl">दिनांक :</span>
            <span className="tk-dates">
              {dateCells.map((c, i) => (
                <span className={`tk-dbox${i === 2 || i === 5 ? ' sep' : ''}`} key={i}>
                  {c}
                </span>
              ))}
            </span>
          </div>

          <div className="tk-row">
            <span className="tk-lbl">भेजने वाले श्री</span>
            <span className="tk-line">{booking.party_name}</span>
            <span className="tk-lbl">कहां से</span>
            <span className="tk-line tk-line-r">{booking.loading_location}</span>
          </div>

          <div className="tk-row">
            <span className="tk-lbl">पाने वाले श्री</span>
            <span className="tk-line">{booking.receiver_name}</span>
            <span className="tk-lbl">कहां तक</span>
            <span className="tk-line tk-line-r">{booking.unloading_location}</span>
          </div>

          <div className="tk-row">
            <span className="tk-lbl">मोटार मालिक मो.नं.</span>
            <span className="tk-line">{booking.truck_owner_mobile}</span>
            <span className="tk-lbl">ड्राइवर का मो.नं.</span>
            <span className="tk-line tk-line-r">{booking.driver_mobile}</span>
          </div>
        </div>

        {/* ================= GOODS TABLE + किराया BOX ================= */}
        <div className="tk-table-wrap">
          <div className="tk-left">
            <table className="tk-goods">
              <thead>
                <tr>
                  <th className="g-h g-h-jat">माल की जात</th>
                  <th className="g-h">दाग</th>
                  <th className="g-h">वजन</th>
                  <th className="g-h">रेट</th>
                  <th className="g-h">टोटल</th>
                  <th className="g-h">एडवांस</th>
                </tr>
              </thead>
              <tbody>
                <tr className="g-body">
                  <td className="g-c g-jat">
                    <span className="g-val">{booking.goods_description}</span>
                    <div className="g-art fx-block">
                      <img src={flowersImg} alt="" className="g-flowers" />
                      <div className="g-kela">लुज केला</div>
                    </div>
                  </td>
                  <td className="g-c">
                    <span className="g-val">{booking.goods_marks}</span>
                  </td>
                  <td className="g-c">
                    <span className="g-val">{booking.quantity}</span>
                  </td>
                  <td className="g-c">
                    <span className="g-val">{booking.rate_paise > 0 ? amt(booking.rate_paise) : ''}</span>
                  </td>
                  <td className="g-c">
                    <span className="g-val">
                      {booking.quantity && booking.rate_paise > 0
                        ? amt(Math.round(Number(booking.quantity) * booking.rate_paise) || 0)
                        : ''}
                    </span>
                  </td>
                  <td className="g-c">
                    <span className="g-val">{booking.paid_paise > 0 ? amt(booking.paid_paise) : ''}</span>
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="tk-panrow">
              <span className="pan-cell fx-block">Pan No. {settings.pan_no}</span>
              <span className="topay-cell fx-block">TO PAY</span>
              <span className="pan-amt">{amt(toPay)}/-</span>
            </div>
          </div>

          <table className="tk-kiraya">
            <tbody>
              <tr>
                <th colSpan={2} className="k-head fx-block">
                  किराया
                </th>
              </tr>
              <tr>
                <td className="k-lbl fx-block">भाड़ा</td>
                <td className="k-val">{amt(booking.freight_paise)}</td>
              </tr>
              <tr>
                <td className="k-lbl fx-block">बीमा</td>
                <td className="k-val">{amt(booking.insurance_paise)}</td>
              </tr>
              <tr>
                <td className="k-lbl fx-block">मंडी खर्च</td>
                <td className="k-val">{amt(booking.mandi_charges_paise)}</td>
              </tr>
              <tr>
                <td className="k-lbl fx-block">फोम पत्र</td>
                <td className="k-val">{amt(booking.foam_charges_paise)}</td>
              </tr>
              <tr>
                <td className="k-lbl fx-block">&nbsp;</td>
                <td className="k-val">{booking.other_charges_paise > 0 ? amt(booking.other_charges_paise) : ''}</td>
              </tr>
              <tr>
                <td className="k-lbl fx-block">एडवांस</td>
                <td className="k-val">{booking.paid_paise > 0 ? amt(booking.paid_paise) : ''}</td>
              </tr>
              <tr>
                <td className="k-lbl k-total fx-block">टोटल</td>
                <td className="k-val k-total">{amt(total)}/-</td>
              </tr>
            </tbody>
          </table>

          {/* diagonal watermark, exactly as on the original stationery */}
          <div className="tk-watermark fx-block" aria-hidden>
            Maharashtra Hariyana Transport Co.
          </div>
        </div>

        {/* ================= FOOTER ================= */}
        <div className="tk-footer">
          <span className="ft-item fx-block">
            मालिक की सही <span className="ft-rule" />
          </span>
          <span className="ft-item fx-block">
            गवाह <span className="ft-rule" />
          </span>
          <span className="ft-item">
            <span className="fx-block">बाकी :</span>{' '}
            <b className="ft-co">{settings.business_name}</b>
          </span>
        </div>

        <div className="tk-printer fx-block">Om.Bsl.9284414546</div>

        {/* watermark across the goods area (kept above cells, below text) */}
      </div>
    );
  }

  // Overlay wrapper (Mode B): shift + scale for pre-printed stationery
  const body = (
    <div
      className={`receipt-paper${overlay ? ' overlay-mode' : ''}`}
      style={{
        width: `${settings.paper_width_mm}mm`,
        minHeight: `${settings.paper_height_mm}mm`,
        boxSizing: 'border-box',
        padding: `${settings.margin_top_mm}mm ${settings.margin_right_mm}mm ${settings.margin_bottom_mm}mm ${settings.margin_left_mm}mm`,
        fontSize: '8.6pt',
        lineHeight: 1.3,
        color: '#000',
        ...(overlay
          ? {
              transform: `translate(${dx}mm, ${dy}mm) scale(${scale})`,
              transformOrigin: 'top left' as const,
            }
          : {}),
      }}
    >
      {ticketContent}
    </div>
  );

  return body;
}
