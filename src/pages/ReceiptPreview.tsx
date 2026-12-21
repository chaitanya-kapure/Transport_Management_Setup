import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, FileDown, Printer } from 'lucide-react';
import { api, errMessage } from '../lib/api';
import type { Booking, PrinterInfo, Settings } from '../shared/types';
import { Spinner, Button } from '../components/ui';
import { useToast } from '../components/Toast';
import ReceiptTemplate from '../receipt/ReceiptTemplate';

/**
 * Dedicated receipt preview screen: shows EXACTLY what will be printed
 * (same component, same paper geometry), with print / PDF controls.
 * `?print=1` triggers printing automatically (used by "Save & Print").
 */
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
      if (!b) {
        setError('Receipt not found. It may have been deleted.');
      } else {
        setBooking(b);
      }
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

  // Paper geometry (orientation folded into effective dimensions so that
  // screen, @page CSS, print mediaSize and PDF all agree exactly).
  const w = settings ? (settings.landscape ? settings.paper_height_mm : settings.paper_width_mm) : 210;
  const h = settings ? (settings.landscape ? settings.paper_width_mm : settings.paper_height_mm) : 148;

  const doPrint = useCallback(async () => {
    if (!settings || busy) return;
    setBusy(true);
    try {
      const res = await api.print.page({
        device_name: device,
        copies,
        paper_width_mm: w,
        paper_height_mm: h,
        margins_type: 1, // none — margins come from the paper padding below
        print_background: true,
        silent: false,
      });
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(false);
    }
  }, [settings, busy, device, copies, w, h, toast]);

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

  // Auto-print when arriving via "Save & Print" (?print=1)
  useEffect(() => {
    if (booking && settings && searchParams.get('print') === '1' && !autoPrinted.current) {
      autoPrinted.current = true;
      void doPrint();
    }
  }, [booking, settings, searchParams, doPrint]);

  if (loading) return <Spinner label="Loading receipt…" />;

  if (error || !booking || !settings) {
    return (
      <div className="receipt-page mx-auto max-w-lg py-16 text-center">
        <p className="text-sm font-medium text-red-600">{error || 'Receipt unavailable'}</p>
        <div className="mt-4">
          <Button variant="secondary" onClick={() => navigate('/bookings')}>
            <ArrowLeft size={16} /> Back to Bookings
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-slate-200">
      {/* Page geometry: identical for screen, print preview and PDF.
          In print: wrapper padding removed and the paper sized to exactly one
          page — otherwise the flex ticket (unbreakable in Chrome pagination)
          gets pushed entirely onto page 2, leaving page 1 blank. */}
      <style>{`
        @page { size: ${w}mm ${h}mm; margin: 0; }
        @media print {
          .min-h-full { min-height: 0 !important; background: #fff !important; }
          .print-wrap { padding: 0 !important; }
          .receipt-paper { min-height: ${h}mm !important; }
        }
      `}</style>

      <div className="no-print sticky top-0 z-10 border-b border-slate-200 bg-white px-6 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => navigate('/bookings')}>
            <ArrowLeft size={16} /> Back
          </Button>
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
              {w} × {h} mm
            </span>
            <Button onClick={doPrint} disabled={busy}>
              <Printer size={16} /> Print
            </Button>
            <Button variant="secondary" onClick={doPdf} disabled={busy}>
              <FileDown size={16} /> Save PDF
            </Button>
          </div>
        </div>
      </div>

      <div className="print-wrap flex justify-center px-6 py-6">
        {/* effective paper dims (orientation already folded in) */}
        <ReceiptTemplate booking={booking} settings={{ ...settings, paper_width_mm: w, paper_height_mm: h }} />
      </div>
    </div>
  );
}
