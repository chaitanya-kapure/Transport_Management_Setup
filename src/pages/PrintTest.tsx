import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileDown, Printer } from 'lucide-react';
import { api, errMessage } from '../lib/api';
import type { PrinterInfo, Settings } from '../shared/types';
import { PageHeader, Button, Field, Input, Select, EmptyState, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';

/** One printer's Mode B calibration offset. */
interface Calib {
  x: number;
  y: number;
  scale: number;
}

const ZERO_CALIB: Calib = { x: 0, y: 0, scale: 100 };

function readCalibMap(settings: Settings): Record<string, Calib> {
  try {
    const raw = JSON.parse(settings.calib_map || '{}') as Record<string, Partial<Calib>>;
    const out: Record<string, Calib> = {};
    for (const [k, v] of Object.entries(raw)) {
      out[k] = {
        x: typeof v.x === 'number' && Number.isFinite(v.x) ? v.x : 0,
        y: typeof v.y === 'number' && Number.isFinite(v.y) ? v.y : 0,
        scale: typeof v.scale === 'number' && Number.isFinite(v.scale) ? Math.min(200, Math.max(50, v.scale)) : 100,
      };
    }
    return out;
  } catch {
    return {};
  }
}

/** Saved calibration for the selected printer, falling back to the global offsets. */
function calibFor(settings: Settings, device: string): Calib {
  if (device) {
    const e = readCalibMap(settings)[device];
    if (e) return e;
  }
  return {
    x: settings.overlay_offset_x_mm || 0,
    y: settings.overlay_offset_y_mm || 0,
    scale: Math.min(200, Math.max(50, settings.overlay_scale_pct || 100)),
  };
}

/** Small L-shaped corner marker drawn over the border rectangle corners. */
function CornerMarker({ position }: { position: 'tl' | 'tr' | 'bl' | 'br' }) {
  const size = '5mm';
  const style: React.CSSProperties = { position: 'absolute', width: size, height: size };
  if (position === 'tl') Object.assign(style, { top: -1, left: -1, borderTop: '2px solid #000', borderLeft: '2px solid #000' });
  if (position === 'tr') Object.assign(style, { top: -1, right: -1, borderTop: '2px solid #000', borderRight: '2px solid #000' });
  if (position === 'bl') Object.assign(style, { bottom: -1, left: -1, borderBottom: '2px solid #000', borderLeft: '2px solid #000' });
  if (position === 'br') Object.assign(style, { bottom: -1, right: -1, borderBottom: '2px solid #000', borderRight: '2px solid #000' });
  return <div style={style} />;
}

const clampNum = (v: string, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export default function PrintTest() {
  const toast = useToast();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [printers, setPrinters] = useState<PrinterInfo[]>([]);
  const [deviceName, setDeviceName] = useState('');
  const [copies, setCopies] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);

  // Draft calibration being edited (mm offsets + scale %).
  const [cal, setCal] = useState<Calib>(ZERO_CALIB);

  useEffect(() => {
    (async () => {
      try {
        const [s, pr] = await Promise.all([
          api.settings.getAll(),
          api.print.printers().catch(() => [] as PrinterInfo[]),
        ]);
        setSettings(s);
        setPrinters(pr);
        setDeviceName(s.default_printer || '');
        setCopies(s.default_copies >= 1 ? s.default_copies : 1);
        setCal(calibFor(s, s.default_printer || ''));
      } catch (e) {
        setLoadError(errMessage(e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Selecting another printer loads ITS saved calibration into the draft.
  useEffect(() => {
    if (settings) setCal(calibFor(settings, deviceName));
  }, [deviceName, settings]);

  const printerLabel = deviceName
    ? printers.find((p) => p.name === deviceName)?.displayName ?? deviceName
    : 'System default';

  async function saveCalibration() {
    if (!settings) return;
    setBusy(true);
    try {
      const patch: Partial<Settings> = {};
      if (deviceName) {
        const map = readCalibMap(settings);
        map[deviceName] = cal;
        patch.calib_map = JSON.stringify(map);
      } else {
        // No named printer selected: the values apply to every printer.
        patch.overlay_offset_x_mm = cal.x;
        patch.overlay_offset_y_mm = cal.y;
        patch.overlay_scale_pct = cal.scale;
      }
      const s = await api.settings.update(patch);
      setSettings(s);
      toast.success(`Calibration saved for ${printerLabel}`);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function resetCalibration() {
    if (!settings) return;
    setBusy(true);
    try {
      const patch: Partial<Settings> = {};
      if (deviceName) {
        const map = readCalibMap(settings);
        delete map[deviceName];
        patch.calib_map = JSON.stringify(map);
      } else {
        patch.overlay_offset_x_mm = 0;
        patch.overlay_offset_y_mm = 0;
        patch.overlay_scale_pct = 100;
      }
      const s = await api.settings.update(patch);
      setSettings(s);
      setCal(ZERO_CALIB);
      toast.success(`Calibration reset for ${printerLabel}`);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function doPrint() {
    if (!settings) return;
    setBusy(true);
    try {
      const res = await api.print.page({
        device_name: deviceName || undefined,
        silent: false,
        copies,
        landscape: settings.landscape === 1,
        paper_width_mm: settings.paper_width_mm,
        paper_height_mm: settings.paper_height_mm,
        margins_type: 3,
        margin_top_mm: settings.margin_top_mm,
        margin_right_mm: settings.margin_right_mm,
        margin_bottom_mm: settings.margin_bottom_mm,
        margin_left_mm: settings.margin_left_mm,
      });
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function doPdf() {
    if (!settings) return;
    setBusy(true);
    try {
      const res = await api.print.pdf({
        paper_width_mm: settings.paper_width_mm,
        paper_height_mm: settings.paper_height_mm,
        landscape: settings.landscape === 1,
        margin_top_mm: settings.margin_top_mm,
        margin_right_mm: settings.margin_right_mm,
        margin_bottom_mm: settings.margin_bottom_mm,
        margin_left_mm: settings.margin_left_mm,
      });
      if (res.canceled) toast.info(res.message);
      else if (res.path) toast.success(res.message);
      else toast.error(res.message);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="px-8 py-7">
        <PageHeader title="Print Calibration" />
        <Spinner label="Loading…" />
      </div>
    );
  }

  if (loadError || !settings) {
    return (
      <div className="px-8 py-7">
        <PageHeader title="Print Calibration" />
        <EmptyState
          title="Could not load settings"
          message={loadError || 'Unexpected error occurred'}
          action={
            <Link to="/settings" className="text-sm font-medium text-green-600 hover:underline">
              Go to Settings
            </Link>
          }
        />
      </div>
    );
  }

  // ---- Paper geometry (mm) -------------------------------------------------
  const w = settings.paper_width_mm > 0 ? settings.paper_width_mm : 254;
  const h = settings.paper_height_mm > 0 ? settings.paper_height_mm : 190.5;
  const mt = Math.max(0, settings.margin_top_mm);
  const mr = Math.max(0, settings.margin_right_mm);
  const mb = Math.max(0, settings.margin_bottom_mm);
  const ml = Math.max(0, settings.margin_left_mm);

  const contentW = Math.max(20, w - ml - mr);
  const contentH = Math.max(20, h - mt - mb);
  const infoH = 14; // mm reserved for the info line at the bottom
  const boxH = Math.max(20, contentH - infoH);

  // Ruler ticks every 1 cm; keep the last label fully inside the box.
  const tickCount = Math.max(1, Math.floor((contentW - 4) / 10));
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => i);

  const textSamples = [8, 10, 12, 14];
  const gridCells = ['Top Left', 'Top Center', 'Top Right', 'Bottom Left', 'Bottom Center', 'Bottom Right'];

  // Where the Mode B anchor sits on the page before calibration: the ticket
  // artwork origin measured from the PDF (24.74, 9.39 mm). The crosshair below
  // is then moved by exactly the draft calibration values, so
  //   original coordinate + calibration offset = final position
  // can be verified with a ruler on the printed sheet.
  const anchorX = 24.74 - ml;
  const anchorY = 9.39 - mt;

  return (
    <div className="min-h-full">
      <div className="no-print px-8 pt-7">
        <PageHeader
          title="Print Calibration"
          subtitle="Adjust the Mode B (values-only) position for the selected printer, then print a test page"
          actions={
            <Link
              to="/settings"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft size={15} />
              Back to Settings
            </Link>
          }
        />

        {/* Toolbar — hidden when printing */}
        <div className="mb-6 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-end gap-4">
            <Field label="Printer" className="w-64" hint="Calibration is saved per printer">
              <Select value={deviceName} onChange={(e) => setDeviceName(e.target.value)}>
                <option value="">System default (applies to all)</option>
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.displayName}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="X offset (mm)" className="w-28" hint="Negative = left">
              <Input
                type="number"
                step="0.1"
                min={-30}
                max={30}
                value={cal.x}
                onChange={(e) => setCal((c) => ({ ...c, x: clampNum(e.target.value, -30, 30, 0) }))}
              />
            </Field>
            <Field label="Y offset (mm)" className="w-28" hint="Negative = up">
              <Input
                type="number"
                step="0.1"
                min={-30}
                max={30}
                value={cal.y}
                onChange={(e) => setCal((c) => ({ ...c, y: clampNum(e.target.value, -30, 30, 0) }))}
              />
            </Field>
            <Field label="Scale (%)" className="w-24">
              <Input
                type="number"
                step="1"
                min={50}
                max={200}
                value={cal.scale}
                onChange={(e) => setCal((c) => ({ ...c, scale: clampNum(e.target.value, 50, 200, 100) }))}
              />
            </Field>
            <Field label="Copies" className="w-24">
              <Input
                type="number"
                min={1}
                max={99}
                step={1}
                value={copies}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setCopies(Number.isFinite(n) ? Math.min(99, Math.max(1, Math.trunc(n))) : 1);
                }}
              />
            </Field>
            <Button onClick={() => void saveCalibration()} disabled={busy}>
              Save
            </Button>
            <Button variant="secondary" onClick={() => void resetCalibration()} disabled={busy}>
              Reset
            </Button>
            <Button variant="secondary" onClick={doPrint} disabled={busy}>
              <Printer size={15} />
              {busy ? 'Working…' : 'Print Test Page'}
            </Button>
            <Button variant="secondary" onClick={doPdf} disabled={busy}>
              <FileDown size={15} />
              Save as PDF
            </Button>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Formula used by Mode B printing: original PDF coordinate + calibration offset = final position.
            Measure the crosshair on the printed sheet to verify.
          </p>
        </div>
      </div>

      {/* ---- The test page itself (prints) ---- */}
      <div className="flex justify-center bg-white px-4 py-6">
        <div
          className="receipt-paper"
          style={{
            width: `${w}mm`,
            minHeight: `${h}mm`,
            boxSizing: 'border-box',
            padding: `${mt}mm ${mr}mm ${mb}mm ${ml}mm`,
          }}
        >
          {/* Border rectangle + corner markers */}
          <div
            style={{
              position: 'relative',
              boxSizing: 'border-box',
              height: `${boxH}mm`,
              border: '1px solid #000',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <CornerMarker position="tl" />
            <CornerMarker position="tr" />
            <CornerMarker position="bl" />
            <CornerMarker position="br" />

            {/* Mode B anchor: ticket artwork origin, shifted by the draft calibration */}
            <div
              style={{
                position: 'absolute',
                left: `${anchorX}mm`,
                top: `${anchorY}mm`,
                width: 0,
                height: 0,
                zIndex: 2,
                pointerEvents: 'none',
                transform: `translate(${cal.x}mm, ${cal.y}mm) scale(${cal.scale / 100})`,
                transformOrigin: 'top left',
              }}
            >
              <div style={{ position: 'absolute', left: '-10mm', top: 0, width: '20mm', borderTop: '0.4mm solid #000' }} />
              <div style={{ position: 'absolute', top: '-10mm', left: 0, height: '20mm', borderLeft: '0.4mm solid #000' }} />
              <span style={{ position: 'absolute', left: '1.5mm', top: '1mm', fontSize: '6pt', whiteSpace: 'nowrap' }}>
                Mode B origin · x0={anchorX.toFixed(2)} y0={anchorY.toFixed(2)} mm · +({cal.x},{cal.y}) mm ·{' '}
                {cal.scale}%
              </span>
            </div>

            {/* Horizontal ruler: 1 cm ticks with labels */}
            <div
              style={{
                position: 'relative',
                height: '12mm',
                flexShrink: 0,
                borderBottom: '1px solid #000',
              }}
            >
              {ticks.map((i) => (
                <div
                  key={`t${i}`}
                  style={{
                    position: 'absolute',
                    left: `${i * 10}mm`,
                    top: 0,
                    height: i % 5 === 0 ? '7mm' : '4mm',
                    borderLeft: '1px solid #000',
                  }}
                />
              ))}
              {ticks.map((i) => (
                <span
                  key={`l${i}`}
                  style={{
                    position: 'absolute',
                    left: `${i * 10}mm`,
                    top: '7.5mm',
                    fontSize: '6pt',
                    lineHeight: 1,
                    transform: i === 0 ? 'none' : 'translateX(-50%)',
                  }}
                >
                  {i}
                </span>
              ))}
            </div>

            {/* Text samples */}
            <div style={{ flex: '1 1 auto', padding: '2mm 3mm 1mm', minHeight: 0 }}>
              {textSamples.map((pt) => (
                <p
                  key={pt}
                  style={{ fontSize: `${pt}pt`, lineHeight: 1.3, margin: '1mm 0', fontFamily: 'Arial, sans-serif' }}
                >
                  {pt}pt — The quick brown fox jumps over the lazy dog · 0123456789 · ₹1,23,456.78
                </p>
              ))}
              <p style={{ fontSize: '10pt', lineHeight: 1.4, margin: '2mm 0 1mm' }}>
                हिन्दी नमूना — महाराष्ट्र हरियाणा ट्रांसपोर्ट कं. · भेजने वाले श्री · पाने वाले श्री · कहां से / कहां तक ·
                माल की जात · दाग · वजन · रेट · टोटल · एडवांस · किराया · भाड़ा · बीमा · मंडी खर्च · फोम पत्र · दिनांक ·
                ट्रक नं. · ड्राइवर का मो.नं. · मोटार मालिक मो.नं. · मालिक की सही · गवाह · बाकी · टोटल
              </p>
              <p style={{ fontSize: '9pt', lineHeight: 1.4, margin: '0 0 1mm', color: '#c62828' }}>
                ॥ जय माँ भन मोरीवाली की जय ॥ — (रैवर न्यायालय के अन्तर्गत) — लुज केला — टोटल 72120/- — TO PAY
              </p>
            </div>

            {/* Alignment grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '2mm',
                padding: '0 3mm 3mm',
                flexShrink: 0,
              }}
            >
              {gridCells.map((label) => (
                <div
                  key={label}
                  style={{
                    border: '1px solid #000',
                    textAlign: 'center',
                    padding: '1.5mm 0.5mm',
                    fontSize: '8pt',
                    fontFamily: 'Arial, sans-serif',
                  }}
                >
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* Info line */}
          <p style={{ margin: '2mm 0 0', fontSize: '8pt', fontFamily: 'Arial, sans-serif' }}>
            Paper: {w}x{h} mm, Margins: {mt}/{mr}/{mb}/{ml} mm, Printer: {printerLabel}, Calibration: X {cal.x} mm /
            Y {cal.y} mm / {cal.scale}%
          </p>
        </div>
      </div>

      {/* Note — hidden when printing */}
      <div className="no-print px-8 pb-10">
        <div className="mx-auto max-w-[900px] rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          If the border is clipped or misaligned, first set the correct paper size and margins in Settings, then use
          the X/Y offsets above for the remaining shift. Physical alignment must be checked on the actual printer.
        </div>
      </div>
    </div>
  );
}
