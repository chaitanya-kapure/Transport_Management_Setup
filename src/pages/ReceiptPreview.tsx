import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, FileDown, Home, Printer } from 'lucide-react';
import { api, errMessage } from '../lib/api';
import type { Booking, PrinterInfo, Settings } from '../shared/types';
import { Spinner, Button } from '../components/ui';
import { useToast } from '../components/Toast';
import ReceiptTemplate from '../receipt/ReceiptTemplate';

/**
 * Receipt preview & print screen — shows BOTH print modes of the SAME booking
 * side by side so the operator can compare them before printing:
 *
 *   Mode A — original PDF artwork + values   (printable on blank paper)
 *   Mode B — values only, identical          (for pre-printed stationery)
 *
 * Each column has its own Print button; at print time the other column is
 * hidden with CSS so exactly one ticket reaches the printer.
 *
 * `?print=1` triggers an automatic print of the mode stored in
 * settings.print_mode (used by "Save & Print").
 */

type Mode = 'A' | 'B';

/** Screen-only preview scale (the tickets are 254 mm wide each). */
const PREVIEW_SCALE = 0.58;

function readCalib(settings: Settings, device: string): { x: number; y: number; scale: number } {
  const fallback = {
    x: settings.overlay_offset_x_mm || 0,
    y: settings.overlay_offset_y_mm || 0,
    scale: Math.min(200, Math.max(50, settings.overlay_scale_pct || 100)),
  };
  if (!device) return fallback;
  try {
    const map = JSON.parse(settings.calib_map || '{}') as Record<string, { x?: number; y?: number; scale?: number }>;
    const e = map[device];
    if (!e) return fallback;
    return {
      x: typeof e.x === 'number' ? e.x : fallback.x,
      y: typeof e.y === 'number' ? e.y : fallback.y,
      scale: typeof e.scale === 'number' ? Math.min(200, Math.max(50, e.scale)) : fallback.scale,
    };
  } catch {
    return fallback;
  }
}

export default function ReceiptPreview() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [printers, setPrinters] = useState<PrinterInfo[]>([]);
  const [device, setDevice] = useState('');
  const [copies, setCopies] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const autoPrinted = useRef(false);

  const load = useCallback(async () => {
    try {
      const [b, s] = await Promise.all([api.bookings.get(Number(id)), api.settings.getAll()]);
      if (!b) setError('Receipt not found. It may have been deleted.');
      else setBooking(b);
      setSettings(s);
      setDevice(s.default_printer || '');
      setCopies(s.default_copies || 1);
    } catch (e) {
      setError(errMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
    api.print
      .printers()
      .then(setPrinters)
      .catch(() => setPrinters([]));
  }, [load]);

  // Paper geometry (orientation folded in so screen, @page CSS, print mediaSize
  // and the saved PDF all agree exactly).
  const w = settings ? (settings.landscape ? settings.paper_height_mm : settings.paper_width_mm) : 254;
  const h = settings ? (settings.landscape ? settings.paper_width_mm : settings.paper_height_mm) : 190.5;

  const doPrint = useCallback(
    async (mode: Mode) => {
      if (!settings || busy) return;
      setBusy(true);
      // Hide the other mode while printing (synchronous, before the async IPC).
      document.body.dataset.rvPrint = mode;
      try {
        const res = await api.print.page({
          device_name: device,
          copies,
          paper_width_mm: w,
          paper_height_mm: h,
          margins_type: 1, // none — all offsets live inside the ticket layout
          print_background: true,
          silent: false,
        });
        if (res.success) toast.success(`Mode ${mode}: ${res.message}`);
        else toast.error(res.message || `Mode ${mode}: printing failed`);
      } catch (e) {
        toast.error(errMessage(e));
      } finally {
        delete document.body.dataset.rvPrint;
        setBusy(false);
      }
    },
    [settings, busy, device, copies, w, h, toast]
  );

  const doPdf = useCallback(async () => {
    if (!settings || busy) return;
    setBusy(true);
    try {
      const res = await api.print.pdf({
        paper_width_mm: w,
        paper_height_mm: h,
        margin_top_mm: 0,
        margin_right_mm: 0,
        margin_bottom_mm: 0,
        margin_left_mm: 0,
        print_background: true,
      });
      if (res.canceled) toast.info('PDF save cancelled');
      else if (res.path) toast.success(res.message);
      else toast.error(res.message);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(false);
    }
  }, [settings, busy, w, h, toast]);

  // Auto-print when arriving via "Save & Print" (?print=1) or a reprint action
  // (?print=A / ?print=B). Printing never writes to the database, so a reprint
  // can not create duplicate bookings or payments.
  useEffect(() => {
    if (booking && settings && !autoPrinted.current) {
      const p = searchParams.get('print');
      if (p === '1' || p === 'A' || p === 'B') {
        autoPrinted.current = true;
        const mode: Mode = p === 'A' || p === 'B' ? p : settings.print_mode === 'overlay' ? 'B' : 'A';
        void doPrint(mode);
      }
    }
  }, [booking, settings, searchParams, doPrint]);

  if (loading) return <Spinner label="Loading receipt…" />;

  if (error || !booking || !settings) {
    return (
      <div className="receipt-page mx-auto max-w-lg py-16 text-center">
        <p className="text-sm font-medium text-red-600">{error || 'Receipt unavailable'}</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button variant="secondary" onClick={() => navigate('/bookings')}>
            <ArrowLeft size={16} /> Back to Search
          </Button>
          <Button variant="secondary" onClick={() => navigate('/')}>
            <Home size={16} /> Home
          </Button>
        </div>
      </div>
    );
  }

  const calib = readCalib(settings, device);
  const tplSettings = { ...settings, paper_width_mm: w, paper_height_mm: h };
  // ?only=A|B shows a single mode (used by the verification harness and handy
  // when the operator wants a bigger preview of one mode).
  const onlyParam = searchParams.get('only');
  const only: Mode | null = onlyParam === 'A' || onlyParam === 'B' ? onlyParam : null;

  return (
    <div className="min-h-full bg-slate-200">
      {/* Page geometry: identical for screen, print preview and PDF. */}
      <style>{`
        @page { size: ${w}mm ${h}mm; margin: 0; }
        @media print {
          .min-h-full { min-height: 0 !important; background: #fff !important; }
          .print-wrap { padding: 0 !important; gap: 0 !important; display: block !important; }
          .rv-frame { width: auto !important; height: auto !important; overflow: visible !important; }
          .rv-frame > div { transform: none !important; }
          .rv-col { display: none !important; }
          body[data-rv-print="A"] .rv-col--A,
          body[data-rv-print="B"] .rv-col--B { display: block !important; }
          /* single-mode view (?only=A|B) prints that mode directly */
          .rv-single .rv-col { display: block !important; }
        }
      `}</style>

      <div className="no-print sticky top-0 z-10 border-b border-slate-200 bg-white px-6 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => navigate('/bookings')}>
            <ArrowLeft size={16} /> Back
          </Button>
          <Button variant="secondary" onClick={() => navigate('/')}>
            <Home size={16} /> Home
          </Button>
          <span className="text-sm font-medium text-slate-700">Receipt {booking.receipt_no}</span>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Printer
              <select
                value={device}
                onChange={(e) => setDevice(e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              >
                <option value="">System default</option>
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.displayName}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Copies
              <input
                type="number"
                min={1}
                max={99}
                value={copies}
                onChange={(e) => setCopies(Math.min(99, Math.max(1, Number(e.target.value) || 1)))}
                className="w-16 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              />
            </label>
            <span className="text-xs text-slate-400">
              {w} × {h} mm · 100% scale
            </span>
            <Button variant="secondary" onClick={doPdf} disabled={busy}>
              <FileDown size={16} /> Save PDF
            </Button>
          </div>
        </div>
        {(calib.x !== 0 || calib.y !== 0 || calib.scale !== 100) && (
          <p className="mt-2 text-xs text-amber-700">
            Mode B calibration active for this printer: X {calib.x} mm, Y {calib.y} mm, scale {calib.scale}%
            {' — '}
            change it in Print Calibration.
          </p>
        )}
      </div>

      <div className={`print-wrap flex flex-wrap justify-center gap-6 px-6 py-6${only ? ' rv-single' : ''}`}>
        {only !== 'B' && (
          <ModeColumn
            mode="A"
            title="Mode A — complete ticket"
            hint="Original artwork + values. Print on blank paper."
            booking={booking}
            settings={tplSettings}
            calib={calib}
            paperW={w}
            paperH={h}
            busy={busy}
            onPrint={() => void doPrint('A')}
          />
        )}
        {only !== 'A' && (
          <ModeColumn
            mode="B"
            title="Mode B — values only"
            hint="For pre-printed stationery. Artwork is hidden while printing."
            booking={booking}
            settings={tplSettings}
            calib={calib}
            paperW={w}
            paperH={h}
            busy={busy}
            onPrint={() => void doPrint('B')}
          />
        )}
      </div>
    </div>
  );
}

function ModeColumn({
  mode,
  title,
  hint,
  booking,
  settings,
  calib,
  paperW,
  paperH,
  busy,
  onPrint,
}: {
  mode: Mode;
  title: string;
  hint: string;
  booking: Booking;
  settings: Settings;
  calib: { x: number; y: number; scale: number };
  paperW: number;
  paperH: number;
  busy: boolean;
  onPrint: () => void;
}) {
  return (
    <div className={`rv-col rv-col--${mode}`}>
      <div className="no-print mb-2 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
          <p className="text-xs text-slate-500">{hint}</p>
        </div>
        <Button onClick={onPrint} disabled={busy}>
          <Printer size={16} /> Print {mode}
        </Button>
      </div>
      <div
        className="rv-frame overflow-hidden rounded border border-slate-300 bg-white"
        style={{ width: `${paperW * PREVIEW_SCALE}mm`, height: `${paperH * PREVIEW_SCALE}mm` }}
      >
        <div
          style={{
            transform: `scale(${PREVIEW_SCALE})`,
            transformOrigin: 'top left',
            width: `${paperW}mm`,
            height: `${paperH}mm`,
          }}
        >
          <ReceiptTemplate
            booking={booking}
            settings={settings}
            mode={mode}
            calib={mode === 'B' ? calib : undefined}
            paperWidthMm={paperW}
            paperHeightMm={paperH}
          />
        </div>
      </div>
    </div>
  );
}
