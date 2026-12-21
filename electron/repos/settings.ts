import { getDb } from '../db/connection';
import type { Settings } from '../../src/shared/types';

export const SETTINGS_DEFAULTS: Settings = {
  business_name: '',
  business_address: '',
  business_contact: '',
  receipt_prefix: 'TR-',
  receipt_next: 1,
  receipt_padding: 4,
  paper_size: 'custom',
  paper_width_mm: 210,
  paper_height_mm: 148,
  landscape: 0,
  margin_top_mm: 8,
  margin_right_mm: 8,
  margin_bottom_mm: 8,
  margin_left_mm: 8,
  default_printer: '',
  default_copies: 1,
  receipt_footer: '',
  currency_symbol: '₹',
  date_format: 'DD/MM/YYYY',
  show_commission_on_receipt: 1,
  show_amount_in_words: 1,
  auto_backup_daily: 0,
  backup_on_exit: 0,
  backup_dir: '',
  backup_keep: 30,
};

const NUMERIC_KEYS = new Set<keyof Settings>([
  'receipt_next',
  'receipt_padding',
  'paper_width_mm',
  'paper_height_mm',
  'landscape',
  'margin_top_mm',
  'margin_right_mm',
  'margin_bottom_mm',
  'margin_left_mm',
  'default_copies',
  'show_commission_on_receipt',
  'show_amount_in_words',
  'auto_backup_daily',
  'backup_on_exit',
  'backup_keep',
]);

export function getSettings(): Settings {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  const out = { ...SETTINGS_DEFAULTS };
  for (const key of Object.keys(SETTINGS_DEFAULTS) as (keyof Settings)[]) {
    const v = stored.get(key);
    if (v === undefined) continue;
    if (NUMERIC_KEYS.has(key)) {
      const n = Number(v);
      (out as Record<string, unknown>)[key] = isFinite(n) ? n : SETTINGS_DEFAULTS[key];
    } else {
      (out as Record<string, unknown>)[key] = v;
    }
  }
  return out;
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const db = getDb();
  const stmt = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  const tx = db.transaction(() => {
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || value === null) continue;
      if (!(key in SETTINGS_DEFAULTS)) continue; // ignore unknown keys
      stmt.run(key, String(value));
    }
  });
  tx();
  return getSettings();
}
