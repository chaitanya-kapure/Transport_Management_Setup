import React from 'react';
import type { Booking, Settings } from '../shared/types';
import { amountInWords, formatDate, formatMoney } from '../shared/format';

/**
 * Receipt template — replicates the classic handwritten Indian transport
 * "Lorry Receipt / Goods Transport Receipt" format:
 *
 *  - Business letterhead (name, address, contact) centred at top
 *  - Double-rule heading band with "LORRY RECEIPT", receipt no. and date
 *  - Label/value rows for route, truck, driver and party details
 *  - Goods description row
 *  - Particulars / Amount table (Freight, Other Charges, Total, Advance, Balance)
 *  - Amount in words + office-use row (commission, payment status)
 *  - "Received with thanks" + For <Business> / Authorised Signatory footer
 *
 * NOTE: The client's original handwritten receipt photographs were not available
 * in this workspace, so this template follows the conventional LR format used by
 * Indian transport businesses. Every label is plain text and easy to adjust —
 * see docs/USER_MANUAL.md ("Receipt layout assumptions").
 */
export default function ReceiptTemplate({ booking, settings }: { booking: Booking; settings: Settings }) {
  const cur = settings.currency_symbol || '₹';
  const dateFmt = settings.date_format || 'DD/MM/YYYY';

  const money = (paise: number) => formatMoney(paise, cur);

  return (
    <div
      className="receipt-paper"
      style={{
        width: `${settings.paper_width_mm}mm`,
        minHeight: `${settings.paper_height_mm}mm`,
        boxSizing: 'border-box',
        padding: `${settings.margin_top_mm}mm ${settings.margin_right_mm}mm ${settings.margin_bottom_mm}mm ${settings.margin_left_mm}mm`,
        fontSize: '10.5pt',
        lineHeight: 1.35,
        color: '#000',
      }}
    >
      {/* ---------- Letterhead ---------- */}
      <div style={{ textAlign: 'center', marginBottom: '2mm' }}>
        <div style={{ fontSize: '17pt', fontWeight: 700, letterSpacing: '0.5px', wordBreak: 'break-word' }}>
          {settings.business_name || 'TRANSPORT BUSINESS'}
        </div>
        {settings.business_address && (
          <div style={{ fontSize: '9.5pt', marginTop: '1mm', whiteSpace: 'pre-line', wordBreak: 'break-word' }}>
            {settings.business_address}
          </div>
        )}
        {settings.business_contact && (
          <div style={{ fontSize: '9.5pt', marginTop: '0.5mm' }}>Contact: {settings.business_contact}</div>
        )}
      </div>

      {/* ---------- Heading band ---------- */}
      <div
        style={{
          border: '1.5px solid #000',
          borderTopWidth: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '1.5mm 3mm',
          gap: '4mm',
        }}
      >
        <div style={{ fontSize: '12.5pt', fontWeight: 700, letterSpacing: '1px', whiteSpace: 'nowrap' }}>
          LORRY RECEIPT
        </div>
        <div style={{ textAlign: 'right', fontSize: '10.5pt', lineHeight: 1.4 }}>
          <div>
            <b>Receipt No:</b> {booking.receipt_no}
          </div>
          <div>
            <b>Date:</b> {formatDate(booking.booking_date, dateFmt)}
          </div>
        </div>
      </div>

      {/* ---------- Route / vehicle / party ---------- */}
      <table style={tableStyle}>
        <tbody>
          <tr>
            <td style={tdLabel}>From (Loading)</td>
            <td style={tdValue}>{booking.loading_location || '—'}</td>
            <td style={tdLabel}>To (Unloading)</td>
            <td style={tdValue}>{booking.unloading_location || '—'}</td>
          </tr>
          <tr>
            <td style={tdLabel}>Truck No</td>
            <td style={tdValue}>{booking.truck_number || '—'}</td>
            <td style={tdLabel}>Truck Owner</td>
            <td style={tdValue}>
              {booking.truck_owner_name || '—'}
              {booking.truck_owner_mobile ? ` (${booking.truck_owner_mobile})` : ''}
            </td>
          </tr>
          <tr>
            <td style={tdLabel}>Driver Name</td>
            <td style={tdValue}>{booking.driver_name || '—'}</td>
            <td style={tdLabel}>Driver Mobile</td>
            <td style={tdValue}>{booking.driver_mobile || '—'}</td>
          </tr>
          <tr>
            <td style={tdLabel}>Party / Consignor</td>
            <td style={{ ...tdValue, fontWeight: 600, wordBreak: 'break-word' }}>{booking.party_name}</td>
            <td style={tdLabel}>Party Mobile</td>
            <td style={tdValue}>{booking.party_mobile || '—'}</td>
          </tr>
          {booking.party_address && (
            <tr>
              <td style={tdLabel}>Party Address</td>
              <td colSpan={3} style={{ ...tdValue, whiteSpace: 'pre-line' }}>
                {booking.party_address}
              </td>
            </tr>
          )}
          <tr>
            <td style={tdLabel}>Goods Description</td>
            <td style={tdValue}>{booking.goods_description || '—'}</td>
            <td style={tdLabel}>Quantity / Weight</td>
            <td style={tdValue}>{booking.quantity || '—'}</td>
          </tr>
          {booking.remarks && (
            <tr>
              <td style={tdLabel}>Remarks</td>
              <td colSpan={3} style={{ ...tdValue, whiteSpace: 'pre-line' }}>
                {booking.remarks}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* ---------- Amounts ---------- */}
      <table style={{ ...tableStyle, marginTop: '-1px' }}>
        <tbody>
          <tr style={{ background: '#f1f5f9' }}>
            <th style={{ ...tdLabel, fontSize: '10.5pt' }}>Particulars</th>
            <th style={{ ...tdAmountHead }}>Amount ({cur})</th>
          </tr>
          {amountRow('Total Truck Freight', money(booking.freight_paise))}
          {booking.other_charges_paise > 0 && amountRow('Other Charges', money(booking.other_charges_paise))}
          {amountRow('Total Payable', money(booking.total_payable_paise), true)}
          {booking.paid_paise > 0 && amountRow('Less: Advance / Received', money(booking.paid_paise))}
          {amountRow('Balance Amount', money(booking.balance_paise), true)}
        </tbody>
      </table>

      {/* ---------- Words + office use ---------- */}
      {settings.show_amount_in_words === 1 && (
        <div style={{ ...tableStyle, borderTop: 'none', padding: '1.5mm 3mm', fontSize: '9.5pt' }}>
          <b>Amount in words:</b> {amountInWords(booking.total_payable_paise)}
        </div>
      )}
      <table style={{ ...tableStyle, borderTop: 'none', marginTop: '-1px' }}>
        <tbody>
          <tr>
            <td style={tdLabel}>Payment Status</td>
            <td style={tdValue}>{booking.payment_status.toUpperCase()}</td>
            {settings.show_commission_on_receipt === 1 && (
              <>
                <td style={tdLabel}>Commission (Office)</td>
                <td style={tdValue}>{money(booking.commission_paise)}</td>
              </>
            )}
          </tr>
        </tbody>
      </table>

      {/* ---------- Footer ---------- */}
      <div
        style={{
          border: '1.5px solid #000',
          borderTop: 'none',
          padding: '2.5mm 3mm 2mm',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '6mm',
        }}
      >
        <div style={{ fontSize: '10pt' }}>
          <div>Received with thanks,</div>
          {settings.receipt_footer && (
            <div style={{ fontSize: '8.5pt', marginTop: '1.5mm', whiteSpace: 'pre-line', wordBreak: 'break-word' }}>
              {settings.receipt_footer}
            </div>
          )}
        </div>
        <div style={{ textAlign: 'center', fontSize: '9.5pt', minWidth: '55mm' }}>
          <div style={{ marginBottom: '9mm' }}>
            For <b>{settings.business_name || 'Transport Business'}</b>
          </div>
          <div style={{ borderTop: '1px solid #000', paddingTop: '1mm' }}>Authorised Signatory</div>
        </div>
      </div>
    </div>
  );

  function amountRow(label: string, value: string, bold = false) {
    return (
      <tr key={label}>
        <td style={{ ...tdLabel, fontWeight: bold ? 700 : 400 }}>{label}</td>
        <td style={{ ...tdAmount, fontWeight: bold ? 700 : 400 }}>{value}</td>
      </tr>
    );
  }
}

// ---------- shared inline styles (mm-precise, print-safe) ----------

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  border: '1.5px solid #000',
};

const tdLabel: React.CSSProperties = {
  border: '1px solid #000',
  padding: '1.4mm 2mm',
  fontSize: '9.5pt',
  fontWeight: 600,
  width: '24%',
  verticalAlign: 'top',
  wordBreak: 'break-word',
  background: '#fafafa',
};

const tdValue: React.CSSProperties = {
  border: '1px solid #000',
  padding: '1.4mm 2mm',
  fontSize: '10.5pt',
  verticalAlign: 'top',
  wordBreak: 'break-word',
  overflowWrap: 'anywhere',
};

const tdAmount: React.CSSProperties = {
  ...tdValue,
  textAlign: 'right',
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap',
  width: '34%',
};

const tdAmountHead: React.CSSProperties = {
  ...tdLabel,
  textAlign: 'right',
  width: '34%',
  background: '#f1f5f9',
};
