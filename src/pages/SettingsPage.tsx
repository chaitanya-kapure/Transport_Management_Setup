import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save } from 'lucide-react';
import { api, errMessage } from '../lib/api';
import type { PaperSize, PrinterInfo, Settings } from '../shared/types';
import { PageHeader, Button, Field, Input, Textarea, Select, EmptyState, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';

/** Physical dimensions (mm) for the preset paper sizes. */
const PAPER_PRESETS: Record<string, { w: number; h: number }> = {
  // Verified from Maharashtra_Faenal_First_Design.pdf: MediaBox 720 x 540 pt
  // = 254 x 190.5 mm (10 x 7.5 in) — the ticket's own paper, never A4.
  Ticket: { w: 254, h: 190.5 },
  A4: { w: 210, h: 297 },
  A5: { w: 148, h: 210 },
  Letter: { w: 215.9, h: 279.4 },
};

const DATE_FORMATS = ['DD/MM/YYYY', 'YYYY-MM-DD', 'MM/DD/YYYY'];

/** Everything editable is a string/boolean in the form; converted on save. */
interface FormState {
  business_name: string;
  business_name_en: string;
  business_address: string;
  business_contact: string;
  pan_no: string;
  lw_serial: string;
  receipt_prefix: string;
  receipt_next: string;
  receipt_padding: string;
  print_mode: 'full' | 'overlay';
  overlay_offset_x_mm: string;
  overlay_offset_y_mm: string;
  overlay_scale_pct: string;
  paper_size: PaperSize;
  paper_width_mm: string;
  paper_height_mm: string;
  landscape: boolean;
  margin_top_mm: string;
  margin_right_mm: string;
  margin_bottom_mm: string;
  margin_left_mm: string;
  default_printer: string;
  default_copies: string;
  currency_symbol: string;
  date_format: string;
}

function settingsToForm(s: Settings): FormState {
  return {
    business_name: s.business_name ?? '',
    business_name_en: s.business_name_en ?? '',
    business_address: s.business_address ?? '',
    business_contact: s.business_contact ?? '',
    pan_no: s.pan_no ?? '',
    lw_serial: s.lw_serial ?? '',
    receipt_prefix: s.receipt_prefix ?? '',
    receipt_next: String(s.receipt_next ?? 1),
    receipt_padding: String(s.receipt_padding ?? 4),
    print_mode: s.print_mode === 'overlay' ? 'overlay' : 'full',
    overlay_offset_x_mm: String(s.overlay_offset_x_mm ?? 0),
    overlay_offset_y_mm: String(s.overlay_offset_y_mm ?? 0),
    overlay_scale_pct: String(s.overlay_scale_pct ?? 100),
    paper_size: s.paper_size ?? 'custom',
    paper_width_mm: String(s.paper_width_mm ?? 254),
    paper_height_mm: String(s.paper_height_mm ?? 190.5),
    landscape: s.landscape === 1,
    margin_top_mm: String(s.margin_top_mm ?? 0),
    margin_right_mm: String(s.margin_right_mm ?? 0),
    margin_bottom_mm: String(s.margin_bottom_mm ?? 0),
    margin_left_mm: String(s.margin_left_mm ?? 0),
    default_printer: s.default_printer ?? '',
    default_copies: String(s.default_copies ?? 1),
    currency_symbol: s.currency_symbol ?? '₹',
    date_format: s.date_format ?? 'DD/MM/YYYY',
  };
}

/** Parse a numeric field: null when empty or not a finite number. */
function numOrNull(value: string): number | null {
  const s = value.trim();
  if (s === '') return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}

type Errors = Partial<Record<keyof FormState, string>>;

function validate(f: FormState): Errors {
  const errs: Errors = {};

  const receiptNext = numOrNull(f.receipt_next);
  if (receiptNext === null || !Number.isInteger(receiptNext) || receiptNext < 1) {
    errs.receipt_next = 'Enter a whole number of 1 or more';
  }

  const padding = numOrNull(f.receipt_padding);
  if (padding === null || !Number.isInteger(padding) || padding < 1 || padding > 8) {
    errs.receipt_padding = 'Enter a whole number between 1 and 8';
  }

  const copies = numOrNull(f.default_copies);
  if (copies === null || !Number.isInteger(copies) || copies < 1 || copies > 99) {
    errs.default_copies = 'Enter a whole number between 1 and 99';
  }

  const margins: (keyof FormState)[] = [
    'margin_top_mm',
    'margin_right_mm',
    'margin_bottom_mm',
    'margin_left_mm',
  ];
  for (const key of margins) {
    const v = numOrNull(f[key] as string);
    if (v === null || v < 0) errs[key] = 'Enter 0 or more (mm)';
  }

  if (f.paper_size === 'custom') {
    const w = numOrNull(f.paper_width_mm);
    const h = numOrNull(f.paper_height_mm);
    if (w === null || w <= 0) errs.paper_width_mm = 'Enter a width greater than 0 (mm)';
    if (h === null || h <= 0) errs.paper_height_mm = 'Enter a height greater than 0 (mm)';
  }

  if (!f.currency_symbol.trim()) errs.currency_symbol = 'Enter a currency symbol';

  const scale = numOrNull(f.overlay_scale_pct);
  if (scale === null || scale < 50 || scale > 200) {
    errs.overlay_scale_pct = 'Enter a scale between 50 and 200 (%)';
  }
  for (const key of ['overlay_offset_x_mm', 'overlay_offset_y_mm'] as const) {
    if (numOrNull(f[key]) === null) errs[key] = 'Enter a number (mm, decimals and negatives allowed)';
  }

  return errs;
}

function buildPatch(f: FormState): Partial<Settings> {
  return {
    business_name: f.business_name.trim(),
    business_name_en: f.business_name_en.trim(),
    business_address: f.business_address,
    business_contact: f.business_contact.trim(),
    pan_no: f.pan_no.trim(),
    lw_serial: f.lw_serial.trim(),
    receipt_prefix: f.receipt_prefix,
    receipt_next: Number(f.receipt_next.trim()),
    receipt_padding: Number(f.receipt_padding.trim()),
    print_mode: f.print_mode,
    overlay_offset_x_mm: Number(f.overlay_offset_x_mm.trim()),
    overlay_offset_y_mm: Number(f.overlay_offset_y_mm.trim()),
    overlay_scale_pct: Number(f.overlay_scale_pct.trim()),
    paper_size: f.paper_size,
    paper_width_mm: Number(f.paper_width_mm.trim()),
    paper_height_mm: Number(f.paper_height_mm.trim()),
    landscape: f.landscape ? 1 : 0,
    margin_top_mm: Number(f.margin_top_mm.trim()),
    margin_right_mm: Number(f.margin_right_mm.trim()),
    margin_bottom_mm: Number(f.margin_bottom_mm.trim()),
    margin_left_mm: Number(f.margin_left_mm.trim()),
    default_printer: f.default_printer,
    default_copies: Number(f.default_copies.trim()),
    currency_symbol: f.currency_symbol,
    date_format: f.date_format,
  };
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

function Check({
  label,
  hint,
  checked,
  onChange,
  className = '',
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  className?: string;
}) {
  return (
    <label className={`flex items-start gap-2.5 ${className}`}>
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-green-600"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="block text-sm font-medium text-slate-700">{label}</span>
        {hint && <span className="block text-xs text-slate-400">{hint}</span>}
      </span>
    </label>
  );
}

export default function SettingsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [printers, setPrinters] = useState<PrinterInfo[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setLoadError('');
    try {
      const [s, pr] = await Promise.all([
        api.settings.getAll(),
        api.print.printers().catch(() => [] as PrinterInfo[]),
      ]);
      setSettings(s);
      setForm(settingsToForm(s));
      setPrinters(pr);
      setErrors({});
    } catch (e) {
      setLoadError(errMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function onPaperSizeChange(size: PaperSize) {
    setForm((prev) => {
      if (!prev) return prev;
      const preset = PAPER_PRESETS[size];
      return {
        ...prev,
        paper_size: size,
        ...(preset ? { paper_width_mm: String(preset.w), paper_height_mm: String(preset.h) } : {}),
      };
    });
    setErrors((prev) => {
      if (!prev.paper_width_mm && !prev.paper_height_mm) return prev;
      const next = { ...prev };
      delete next.paper_width_mm;
      delete next.paper_height_mm;
      return next;
    });
  }

  async function save() {
    if (!form) return;
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error('Please correct the highlighted fields before saving');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.settings.update(buildPatch(form));
      setSettings(updated);
      setForm(settingsToForm(updated));
      toast.success('Settings saved');
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader title="Settings" />
        <Spinner label="Loading settings…" />
      </div>
    );
  }

  if (loadError || !form || !settings) {
    return (
      <div>
        <PageHeader title="Settings" />
        <EmptyState
          title="Could not load settings"
          message={loadError || 'Unexpected error occurred'}
          action={
            <Button variant="secondary" onClick={load}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  // A saved printer that is no longer installed still needs a matching <option>.
  const printerOptions = [...printers];
  if (form.default_printer && !printerOptions.some((p) => p.name === form.default_printer)) {
    printerOptions.push({
      name: form.default_printer,
      displayName: `${form.default_printer} (unavailable)`,
      description: '',
      status: 0,
      isDefault: false,
    });
  }

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Business details, receipt format and printing preferences"
        actions={
          <Button onClick={save} disabled={saving}>
            <Save size={15} />
            {saving ? 'Saving…' : 'Save Settings'}
          </Button>
        }
      />

      <div className="space-y-6">
        {/* 1. Business Information */}
        <Section title="Business Information" description="Printed on the ticket letterhead.">
          <Field label="Company name (Hindi)" hint="Big yellow heading on the ticket">
            <Input
              value={form.business_name}
              onChange={(e) => set('business_name', e.target.value)}
              placeholder="महाराष्ट्र हरियाणा ट्रांसपोर्ट कं."
            />
          </Field>
          <Field label="Company name (English)" hint="Printed under the Hindi heading">
            <Input
              value={form.business_name_en}
              onChange={(e) => set('business_name_en', e.target.value)}
              placeholder="MAHARASHTRA HARIYANA TRANSPORT CO."
            />
          </Field>
          <Field label="Contact numbers" hint="One number per line — printed top-right">
            <Textarea
              value={form.business_contact}
              onChange={(e) => set('business_contact', e.target.value)}
              placeholder={'09011891602\n08882355519'}
            />
          </Field>
          <Field label="Address" hint="Red address band on the ticket">
            <Textarea
              value={form.business_address}
              onChange={(e) => set('business_address', e.target.value)}
              placeholder="Full business address"
            />
          </Field>
          <Field label="Pan No." hint="Yellow band above TO PAY">
            <Input
              value={form.pan_no}
              onChange={(e) => set('pan_no', e.target.value)}
              placeholder="AAXPU2622F"
            />
          </Field>
          <Field label='L/W serial' hint='Handwritten value in the "W" box'>
            <Input
              value={form.lw_serial}
              onChange={(e) => set('lw_serial', e.target.value)}
              placeholder="15035."
            />
          </Field>
        </Section>

        {/* 2. Receipt Numbering */}
        <Section title="Receipt Numbering" description="How receipt numbers are generated.">
          <Field label="Receipt prefix" hint='Added before the number, e.g. "TR-".'>
            <Input
              value={form.receipt_prefix}
              onChange={(e) => set('receipt_prefix', e.target.value)}
              placeholder="TR-"
            />
          </Field>
          <Field label="Next receipt number" required error={errors.receipt_next}>
            <Input
              type="number"
              min={1}
              step={1}
              value={form.receipt_next}
              onChange={(e) => set('receipt_next', e.target.value)}
            />
          </Field>
          <Field
            label="Number padding"
            required
            error={errors.receipt_padding}
            hint="digits, e.g. 4 → 0001"
          >
            <Input
              type="number"
              min={1}
              max={8}
              step={1}
              value={form.receipt_padding}
              onChange={(e) => set('receipt_padding', e.target.value)}
            />
          </Field>
        </Section>

        {/* 3. Receipt Mode (A/B) & Calibration */}
        <Section
          title="Receipt Print Mode"
          description="Mode A prints the complete ticket. Mode B prints only the filled-in values for pre-printed stationery."
        >
          <Field label="Print mode">
            <Select
              value={form.print_mode}
              onChange={(e) => set('print_mode', e.target.value as 'full' | 'overlay')}
            >
              <option value="full">Mode A — Complete receipt</option>
              <option value="overlay">Mode B — Pre-printed stationery (values only)</option>
            </Select>
          </Field>
          <Field label="Calibration sheet" hint="Prints a test grid on the current paper size.">
            <Button variant="secondary" onClick={() => navigate('/print-test')}>
              Open Calibration Page
            </Button>
          </Field>
          <div className="grid grid-cols-2 gap-4 md:col-span-2">
            <Field label="Horizontal offset (mm)" error={errors.overlay_offset_x_mm} hint="Mode B — negative moves left">
              <Input
                type="number"
                step="any"
                value={form.overlay_offset_x_mm}
                onChange={(e) => set('overlay_offset_x_mm', e.target.value)}
              />
            </Field>
            <Field label="Vertical offset (mm)" error={errors.overlay_offset_y_mm} hint="Mode B — negative moves up">
              <Input
                type="number"
                step="any"
                value={form.overlay_offset_y_mm}
                onChange={(e) => set('overlay_offset_y_mm', e.target.value)}
              />
            </Field>
          </div>
          <Field label="Print scale (%)" error={errors.overlay_scale_pct} hint="Mode B — 50 to 200">
            <Input
              type="number"
              min={50}
              max={200}
              step={1}
              value={form.overlay_scale_pct}
              onChange={(e) => set('overlay_scale_pct', e.target.value)}
            />
          </Field>
        </Section>

        {/* 4. Paper & Printing */}
        <Section title="Paper & Printing" description="Paper geometry and default printer.">
          <Field label="Paper size">
            <Select
              value={form.paper_size}
              onChange={(e) => onPaperSizeChange(e.target.value as PaperSize)}
            >
              <option value="Ticket">Ticket (254 × 190.5 mm)</option>
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="A5">A5 (148 × 210 mm)</option>
              <option value="Letter">Letter (215.9 × 279.4 mm)</option>
              <option value="custom">Custom</option>
            </Select>
          </Field>

          {form.paper_size === 'custom' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Width (mm)" required error={errors.paper_width_mm}>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    value={form.paper_width_mm}
                    onChange={(e) => set('paper_width_mm', e.target.value)}
                  />
                </Field>
                <Field label="Height (mm)" required error={errors.paper_height_mm}>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    value={form.paper_height_mm}
                    onChange={(e) => set('paper_height_mm', e.target.value)}
                  />
                </Field>
              </div>
            </>
          )}

          <Check
            label="Landscape orientation"
            hint="Rotate the page 90° when printing."
            checked={form.landscape}
            onChange={(v) => set('landscape', v)}
          />
          <Field label="Default printer" hint="System default is used when blank.">
            <Select value={form.default_printer} onChange={(e) => set('default_printer', e.target.value)}>
              <option value="">System default</option>
              {printerOptions.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.displayName}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-4 md:col-span-2">
            <Field label="Margin top (mm)" error={errors.margin_top_mm}>
              <Input
                type="number"
                min={0}
                step="any"
                value={form.margin_top_mm}
                onChange={(e) => set('margin_top_mm', e.target.value)}
              />
            </Field>
            <Field label="Margin right (mm)" error={errors.margin_right_mm}>
              <Input
                type="number"
                min={0}
                step="any"
                value={form.margin_right_mm}
                onChange={(e) => set('margin_right_mm', e.target.value)}
              />
            </Field>
            <Field label="Margin bottom (mm)" error={errors.margin_bottom_mm}>
              <Input
                type="number"
                min={0}
                step="any"
                value={form.margin_bottom_mm}
                onChange={(e) => set('margin_bottom_mm', e.target.value)}
              />
            </Field>
            <Field label="Margin left (mm)" error={errors.margin_left_mm}>
              <Input
                type="number"
                min={0}
                step="any"
                value={form.margin_left_mm}
                onChange={(e) => set('margin_left_mm', e.target.value)}
              />
            </Field>
          </div>

          <Field label="Default copies" required error={errors.default_copies} hint="1–99">
            <Input
              type="number"
              min={1}
              max={99}
              step={1}
              value={form.default_copies}
              onChange={(e) => set('default_copies', e.target.value)}
            />
          </Field>
        </Section>

        {/* 5. Format */}
        <Section title="Format" description="Currency and date display preferences.">
          <Field label="Currency symbol" required error={errors.currency_symbol}>
            <Input
              value={form.currency_symbol}
              onChange={(e) => set('currency_symbol', e.target.value)}
              placeholder="₹"
              maxLength={6}
            />
          </Field>
          <Field label="Date format">
            <Select value={form.date_format} onChange={(e) => set('date_format', e.target.value)}>
              {DATE_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Select>
          </Field>
        </Section>
      </div>

      <div className="no-print mt-6 flex justify-end">
        <Button onClick={save} disabled={saving}>
          <Save size={15} />
          {saving ? 'Saving…' : 'Save Settings'}
        </Button>
      </div>
    </div>
  );
}
