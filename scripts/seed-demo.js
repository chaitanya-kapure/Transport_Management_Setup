// Seeds demo data into the application database (idempotent).
// Runs under ELECTRON_RUN_AS_NODE so the native module ABI matches.
const path = require('path');
const os = require('os');

const dbPath =
  process.argv[2] ||
  path.join(os.homedir(), 'AppData', 'Roaming', 'Transport Management', 'transport.db');

const { openDatabase, closeDatabase, getDb } = require('../dist/electron/electron/db/connection');
const settings = require('../dist/electron/electron/repos/settings');
const parties = require('../dist/electron/electron/repos/parties');
const trucks = require('../dist/electron/electron/repos/trucks');
const drivers = require('../dist/electron/electron/repos/drivers');
const bookings = require('../dist/electron/electron/repos/bookings');
const payments = require('../dist/electron/electron/repos/payments');

openDatabase(dbPath);
const count = getDb().prepare('SELECT COUNT(*) AS c FROM bookings').get().c;
if (count > 0) {
  console.log(`Already seeded (${count} bookings) — skipping: ${dbPath}`);
  closeDatabase();
  process.exit(0);
}

settings.updateSettings({
  business_name: 'Shri Balaji Roadlines',
  business_address: 'Shop No. 12, Transport Nagar, Near Kalamboli Highway,\nNavi Mumbai, Maharashtra - 410218',
  business_contact: '+91 98200 12345',
  receipt_footer: 'Goods once entrusted will be delivered at destination as per company rules.\nSubject to Mumbai jurisdiction.',
  receipt_prefix: 'TR-',
  receipt_next: 1,
  receipt_padding: 4,
});

const party = parties.createParty({
  name: 'Shri Vishwas Enterprises & Co. (Consignor)',
  mobile: '9876543210',
  address: 'Plot 45, MIDC Industrial Area, Phase II,\nChakan, Pune - 410501, Maharashtra',
});
const truck = trucks.createTruck({
  number: 'MH12AB1234',
  owner_name: 'Ramesh Kumar Suresh Patil',
  owner_mobile: '9822113344',
});
const driver = drivers.createDriver({
  name: 'Suresh Dattatray Jadhav',
  mobile: '9765544332',
  truck_id: truck.id,
});

const b1 = bookings.createBooking({
  booking_date: '2026-12-18',
  party_id: party.id,
  party_name: party.name,
  party_mobile: party.mobile,
  party_address: party.address,
  truck_id: truck.id,
  truck_number: truck.number,
  truck_owner_name: truck.owner_name,
  truck_owner_mobile: truck.owner_mobile,
  driver_id: driver.id,
  driver_name: driver.name,
  driver_mobile: driver.mobile,
  loading_location: 'Chakan, Pune',
  unloading_location: 'Bhiwandi, Thane',
  goods_description: 'Machined auto components in crates (fragile)',
  quantity: '12 MT / 320 Crates',
  freight_paise: 185000,
  other_charges_paise: 2500,
  commission_paise: 7500,
  advance_paise: 50000,
  advance_method: 'UPI',
  remarks: 'Vehicle to report at gate 3. Unloading labour extra payable by party.',
});

bookings.createBooking({
  booking_date: '2026-12-20',
  party_name: 'Ganesh Traders',
  party_mobile: '9812345678',
  truck_number: 'MH04CJ5678',
  driver_name: 'Iqbal Shaikh',
  driver_mobile: '9898989898',
  loading_location: 'Nagpur',
  unloading_location: 'Nashik',
  goods_description: 'Cotton bales',
  quantity: '8 MT',
  freight_paise: 92000,
  commission_paise: 4000,
});

payments.createPayment({
  booking_id: b1.id,
  paid_at: '2026-12-20',
  amount_paise: 60000,
  method: 'Cash',
  remarks: 'Part payment at Nashik',
});

console.log(`Seeded demo data into ${dbPath}`);
closeDatabase();
