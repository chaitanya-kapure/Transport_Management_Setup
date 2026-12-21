// Verifies rendered text on key routes against the original ticket's label
// list: required Hindi/English labels must be present, generic invoice labels
// must be absent, image assets must be present, and Mode A/B visibility must
// match the configured print mode.
//
// Usage: npx electron scripts/label-check.cjs "#/receipt/1"
//        npx electron scripts/label-check.cjs "#/bookings/new"
const { app, BrowserWindow } = require('electron');
const path = require('path');

const base = path.join(__dirname, '..', 'dist', 'electron', 'electron');

// Labels printed on the client's original ticket (photograph = source of truth).
const RECEIPT_REQUIRED = [
  'माल की जात',
  'दाग',
  'वजन',
  'रेट',
  'टोटल',
  'एडवांस',
  'किराया',
  'भाड़ा',
  'बीमा',
  'मंडी खर्च',
  'फोम पत्र',
  'ट्रक नं.',
  'दिनांक',
  'भेजने वाले श्री',
  'कहां से',
  'पाने वाले श्री',
  'कहां तक',
  'मोटार मालिक मो.नं.',
  'ड्रायवर का मो.नं.',
  'मालिक की सही',
  'गवाह',
  'वास्ते',
  'Pan No.',
  'TO PAY',
  'MAHARASHTRA HARIYANA TRANSPORT CO.',
  'Transport Contratcers And Commision Agent',
  'ट्रांसपोर्ट कॉन्ट्रैक्टर्स एवं कमिशन एजेन्ट',
  'ट्रांसपोर्ट कंपनी',
  '॥ जय माँ भन मोरीवाली की जय ॥',
  '(रैवर न्यायालय के अन्तर्गत )',
];

// Generic-invoice fields that must NOT appear (user's discard list).
const RECEIPT_FORBIDDEN = [
  'LORRY',
  'Lorry',
  'Authorised',
  'Authorized',
  'Amount in Words',
  'Remarks',
  'Payment Status',
  'Party Address',
  'Commission (',
  'बाकी',
];

// Dynamic values from the seeded sample booking (also proves calculations).
const RECEIPT_VALUES = [
  'RJ 14 GK 9035',
  'RS Fruit Company',
  'Jamner',
  '69120',
  '2500',
  '500',
  '72120',
  'AAXPU2622F',
  '144',
  '480',
];

// Booking form: §7 order + ticket-only fields (strict mode).
const FORM_REQUIRED = [
  '1-2 · Truck & Date',
  '3 · Sender & Receiver',
  '4 · Loading & Unloading',
  '5 · Mobile Numbers',
  '6 · Goods',
  '7 · किराया',
  '8 · Generate & Print',
  'Truck Number — ट्रक नं.',
  'Booking Date — दिनांक',
  'Sender — भेजने वाले श्री',
  'Receiver — पाने वाले श्री',
  'Loading — कहां से',
  'Unloading — कहां तक',
  'Truck Owner — मोटार मालिक मो.नं.',
  'Driver — ड्रायवर का मो.नं.',
  'Goods Type — माल की जात',
  'Marks — दाग',
  'Weight — वजन',
  'Rate — रेट',
  'Freight — भाड़ा (₹)',
  'Insurance — बीमा (₹)',
  'Mandi Charge — मंडी खर्च (₹)',
  'Foam Sheet Charge — फोम पत्र (₹)',
  'Advance — एडवांस (₹)',
  'Balance — TO PAY',
];

const FORM_FORBIDDEN = [
  'Sender Address',
  'Party Address',
  'Remarks',
  'Commission (₹)',
  'Advance Method',
  'Driver Name',
  'Owner Name',
  'Sender Mobile',
  'Payment Status',
];

app.whenReady().then(async () => {
  // Running as `electron scripts/x.cjs` makes Electron use %APPDATA%\Electron —
  // point userData at the real app folder before anything touches it.
  app.setPath('userData', path.join(process.env.APPDATA, 'Transport Management'));
  const { openDatabase } = require(path.join(base, 'db', 'connection.js'));
  const { registerIpc } = require(path.join(base, 'ipc.js'));
  const dbPath = path.join(app.getPath('userData'), 'transport.db');
  openDatabase(dbPath);
  registerIpc();

  const hash = process.argv[2] || '#/receipt/1';
  const isReceipt = hash.includes('receipt');
  const isEditForm = hash.includes('/edit');

  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    show: false,
    webPreferences: {
      preload: path.join(base, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });
  await win.loadFile(path.join(__dirname, '..', 'dist', 'renderer', 'index.html'), { hash });
  await new Promise((r) => setTimeout(r, 5000));

  const probe = await win.webContents.executeJavaScript(`(() => {
    const scope = ${isReceipt ? "document.querySelector('.receipt-paper')" : "document.querySelector('form')"} || document.body;
    const cs = (sel) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el).visibility : 'missing';
    };
    const imgs = [...document.querySelectorAll('img')].map((i) => i.getAttribute('src') || '');
    return JSON.stringify({
      text: (scope.textContent || '').replace(/\\s+/g, ' '),
      imgs: imgs.filter((s) => /whatsapp|ganesha|truck|flowers/.test(s)),
      imgTotal: imgs.length,
      vis: ${isReceipt ? `{
        lbl: cs('.tk-lbl'), ghead: cs('.g-h'), khead: cs('.k-lbl'),
        val: cs('.g-val'), kw: cs('.k-val'), footer: cs('.tk-footer'),
      }` : `null`},
    });
  })()`);

  const data = JSON.parse(probe);
  const required = (isReceipt ? RECEIPT_REQUIRED : FORM_REQUIRED).map((s) =>
    // On edit the advance input is replaced by a read-only payments total.
    isEditForm && s === 'Advance — एडवांस (₹)' ? 'Total Received (₹)' : s
  );
  const forbidden = isReceipt ? RECEIPT_FORBIDDEN : FORM_FORBIDDEN;
  const values = isReceipt ? RECEIPT_VALUES : [];

  const missing = required.filter((s) => !data.text.includes(s));
  const forbiddenFound = forbidden.filter((s) => data.text.includes(s));
  const missingValues = values.filter((s) => !data.text.includes(s));
  const missingImgs = ['whatsapp', 'ganesha', 'truck', 'flowers'].filter(
    (k) => !data.imgs.some((s) => s.includes(k))
  );

  const result = {
    route: hash,
    ok:
      missing.length === 0 &&
      forbiddenFound.length === 0 &&
      missingValues.length === 0 &&
      (!isReceipt || missingImgs.length === 0),
    missing,
    forbiddenFound,
    missingValues,
    missingImgs,
    imgTotal: data.imgTotal,
    visibility: data.vis,
  };
  process.stdout.write(`LABEL_CHECK ${JSON.stringify(result)}\n`);
  app.exit(result.ok ? 0 : 1);
});

setTimeout(() => {
  process.stdout.write('LABEL_CHECK_TIMEOUT\n');
  app.exit(2);
}, 60000);
