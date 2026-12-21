// One-off seed: set letterhead settings + one sample booking that mirrors the
// client's photographed ticket, so the receipt can be visually compared.
// Run: cross-env ELECTRON_RUN_AS_NODE=1 electron scripts/seed-ticket-sample.cjs
const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(process.env.APPDATA, 'Transport Management', 'transport.db');
const db = new Database(dbPath);

const up = db.prepare(
  'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
);
const set = (k, v) => up.run(k, v);

set('business_name', 'महाराष्ट्र हरियाणा ट्रांसपोर्ट कं.');
set('business_name_en', 'MAHARASHTRA HARIYANA TRANSPORT CO.');
set(
  'business_address',
  'भारतीबुवा मण्डी के पास, नियर हरियाणा-पंजाब होटल, सावदा - रैवर रोड, सावदा ता.रैवर जि.जलगाव (महाराष्ट्र)'
);
set('business_contact', '09011891602\n08882355519');
set('pan_no', 'AAXPU2622F');
set('lw_serial', '15035.');
set('print_mode', 'full');
set('overlay_offset_x_mm', '0');
set('overlay_offset_y_mm', '0');
set('overlay_scale_pct', '100');

const existing = db.prepare('SELECT id FROM bookings ORDER BY id LIMIT 1').get();
let id;
if (existing) {
  id = existing.id;
  db.prepare(
    `UPDATE bookings SET
      booking_date = '2026-11-03',
      party_name = 'RS Fruit Company',
      receiver_name = '',
      loading_location = 'Jamner',
      unloading_location = 'कोसली (HR)',
      truck_number = 'RJ 14 GK 9035',
      truck_owner_mobile = '',
      driver_mobile = '9992071220',
      goods_description = '',
      goods_marks = '',
      quantity = '144',
      rate_paise = 48000,
      freight_paise = 6912000,
      insurance_paise = 250000,
      mandi_charges_paise = 50000,
      foam_charges_paise = 0,
      other_charges_paise = 0,
      commission_paise = 0,
      total_payable_paise = 7212000,
      paid_paise = 0,
      balance_paise = 7212000,
      payment_status = 'pending'
    WHERE id = ?`
  ).run(id);
} else {
  const info = db
    .prepare(
      `INSERT INTO bookings (
        receipt_no, booking_date, status, party_name, truck_number, driver_mobile,
        loading_location, unloading_location, quantity, rate_paise,
        freight_paise, insurance_paise, mandi_charges_paise, foam_charges_paise,
        total_payable_paise, paid_paise, balance_paise, payment_status
      ) VALUES (
        'TR-0001', '2026-11-03', 'booked', 'RS Fruit Company', 'RJ 14 GK 9035', '9992071220',
        'Jamner', 'कोसली (HR)', '144', 48000,
        6912000, 250000, 50000, 0,
        7212000, 0, 7212000, 'pending'
      )`
    )
    .run();
  id = Number(info.lastInsertRowid);
}
db.close();
console.log('SEEDED_BOOKING_ID=' + id);
