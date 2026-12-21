// Formatting helpers shared by renderer (and usable in main process).

/** Paise -> rupee string with Indian digit grouping, e.g. 123456.78 -> "₹1,23,456.78" */
export function formatMoney(paise: number, symbol = '₹'): string {
  const neg = paise < 0;
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const p = abs % 100;
  const grouped = groupIndian(rupees);
  const dec = String(p).padStart(2, '0');
  return `${neg ? '-' : ''}${symbol}${grouped}.${dec}`;
}

/** Indian style grouping: last 3 digits, then groups of 2. */
export function groupIndian(n: number): string {
  const s = String(n);
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  let rest = s.slice(0, -3);
  const parts: string[] = [];
  while (rest.length > 2) {
    parts.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest.length) parts.unshift(rest);
  return parts.join(',') + ',' + last3;
}

/** "1234.56" or 1234.56 -> paise integer. Returns 0 for invalid input. */
export function toPaise(value: string | number): number {
  if (typeof value === 'number') {
    if (!isFinite(value)) return 0;
    return Math.round(value * 100);
  }
  const cleaned = value.replace(/[,₹\s]/g, '');
  if (!cleaned || isNaN(Number(cleaned))) return 0;
  return Math.round(Number(cleaned) * 100);
}

/** Paise integer -> plain rupee decimal string for input fields, e.g. 123456 -> "1234.56" */
export function paiseToInput(paise: number): string {
  if (!paise) return '';
  return (paise / 100).toFixed(paise % 100 === 0 ? 0 : 2);
}

/** yyyy-MM-dd -> today's date string */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Format a yyyy-MM-dd date according to settings.
 * Supports DD/MM/YYYY, YYYY-MM-DD, MM/DD/YYYY.
 */
export function formatDate(iso: string, format = 'DD/MM/YYYY'): string {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d] = m;
  switch (format) {
    case 'YYYY-MM-DD':
      return `${y}-${mo}-${d}`;
    case 'MM/DD/YYYY':
      return `${mo}/${d}/${y}`;
    case 'DD/MM/YYYY':
    default:
      return `${d}/${mo}/${y}`;
  }
}

/** Month key "YYYY-MM" -> "Dec 2026" */
export function formatMonthLabel(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return monthKey;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${names[Number(m[2]) - 1]} ${m[1]}`;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return TENS[t] + (o ? ' ' + ONES[o] : '');
}

function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  let s = '';
  if (h) s += ONES[h] + ' Hundred';
  if (r) s += (h ? ' ' : '') + twoDigits(r);
  return s;
}

/** Indian numbering: 1,00,00,000 -> crore, lakh, thousand. */
export function numberToWordsIndian(n: number): string {
  if (n === 0) return 'Zero';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  const parts: string[] = [];
  if (crore) parts.push(threeDigits(crore) + ' Crore');
  if (lakh) parts.push(twoDigits(lakh) + ' Lakh');
  if (thousand) parts.push(twoDigits(thousand) + ' Thousand');
  if (rest) parts.push(threeDigits(rest));
  return parts.join(' ');
}

/** 123456 paise -> "Rupees One Thousand Two Hundred Thirty Four and Fifty Six Paise Only" */
export function amountInWords(paise: number): string {
  const neg = paise < 0;
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const p = abs % 100;
  let words = `Rupees ${numberToWordsIndian(rupees)}`;
  if (p) words += ` and ${numberToWordsIndian(p)} Paise`;
  words += ' Only';
  return (neg ? 'Minus ' : '') + words;
}

/** Validate Indian mobile number: 10 digits starting 6-9, optional +91/0 prefix. */
export function isValidMobile(value: string): boolean {
  if (!value) return true; // optional field
  const v = value.replace(/[\s\-()]/g, '');
  return /^(\+91|0)?[6-9]\d{9}$/.test(v);
}

/** Validate a non-negative money amount string (input field). */
export function isValidAmount(value: string): boolean {
  if (!value) return true;
  const v = value.replace(/[,₹\s]/g, '');
  return /^\d+(\.\d{1,2})?$/.test(v);
}
