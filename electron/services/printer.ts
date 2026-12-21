import type { WebContents } from 'electron';
import type { PdfOptions, PdfResult, PrintPageOptions, PrintResult, PrinterInfo } from '../../src/shared/types';

const MM_TO_MICRONS = 1000;
const MM_TO_INCH = 1 / 25.4;
const MM_TO_PX96 = 96 / 25.4; // CSS pixels at 96 DPI (Chromium print margins)

/** Physical paper size in millimetres (orientation is passed separately as a flag). */
function paperMm(opts: { paper_width_mm?: number; paper_height_mm?: number }) {
  const w = opts.paper_width_mm && opts.paper_width_mm > 0 ? opts.paper_width_mm : 210;
  const h = opts.paper_height_mm && opts.paper_height_mm > 0 ? opts.paper_height_mm : 297;
  return { w, h };
}

export async function listPrinters(contents: WebContents): Promise<PrinterInfo[]> {
  try {
    const printers = await contents.getPrintersAsync();
    return printers.map((p) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      description: p.description || '',
      status: p.status,
      isDefault: p.isDefault,
    }));
  } catch {
    return [];
  }
}

/**
 * Print the page currently displayed by the given WebContents.
 * Resolves only after Electron's print callback fires, so success is never
 * claimed without an actual result.
 *
 * Units (verified against Electron v34.5.8 source):
 *  - webContents.print pageSize object: microns
 *  - webContents.print custom margins:   pixels @96dpi
 */
export function printPage(contents: WebContents, opts: PrintPageOptions = {}): Promise<PrintResult> {
  const { w, h } = paperMm(opts);
  const options: Record<string, unknown> = {
    silent: opts.silent ?? false,
    deviceName: opts.device_name || undefined,
    printBackground: opts.print_background ?? true,
    landscape: opts.landscape ?? false,
    pageSize: { width: Math.round(w * MM_TO_MICRONS), height: Math.round(h * MM_TO_MICRONS) },
    copies: Math.min(Math.max(opts.copies ?? 1, 1), 99),
    collate: true,
  };

  const marginType = opts.margins_type ?? 3; // default: custom from settings
  if (marginType === 3) {
    options.margins = {
      marginType: 'custom',
      top: Math.round((opts.margin_top_mm ?? 8) * MM_TO_PX96),
      right: Math.round((opts.margin_right_mm ?? 8) * MM_TO_PX96),
      bottom: Math.round((opts.margin_bottom_mm ?? 8) * MM_TO_PX96),
      left: Math.round((opts.margin_left_mm ?? 8) * MM_TO_PX96),
    };
  } else {
    // 0 = default, 1 = none, 2 = minimum (Chromium MarginType enum order)
    options.margins = {
      marginType: (['default', 'none', 'printableArea', 'custom'] as const)[marginType] ?? 'default',
    };
  }

  return new Promise((resolve) => {
    try {
      contents.print(options as never, (success, failureReason) => {
        if (success) {
          resolve({ success: true, message: `Printed ${options.copies} cop${Number(options.copies) === 1 ? 'y' : 'ies'}` });
        } else {
          resolve({
            success: false,
            message: failureReason
              ? `Print failed: ${failureReason}`
              : 'Print failed (no printer available or print was cancelled)',
          });
        }
      });
    } catch (err) {
      resolve({ success: false, message: `Print failed: ${(err as Error).message}` });
    }
  });
}

/**
 * Render the current page to PDF and ask the user where to save it.
 * Units: printToPDF pageSize and margins are inches (verified against source).
 */
export async function printPdf(contents: WebContents, opts: PdfOptions = {}): Promise<PdfResult> {
  try {
    const { w, h } = paperMm(opts);
    const buffer = await contents.printToPDF({
      landscape: opts.landscape ?? false,
      printBackground: opts.print_background ?? true,
      pageSize: { width: Number((w * MM_TO_INCH).toFixed(4)), height: Number((h * MM_TO_INCH).toFixed(4)) },
      margins: {
        top: Number(((opts.margin_top_mm ?? 8) * MM_TO_INCH).toFixed(4)),
        right: Number(((opts.margin_right_mm ?? 8) * MM_TO_INCH).toFixed(4)),
        bottom: Number(((opts.margin_bottom_mm ?? 8) * MM_TO_INCH).toFixed(4)),
        left: Number(((opts.margin_left_mm ?? 8) * MM_TO_INCH).toFixed(4)),
      },
    } as never);
    const { dialog, BrowserWindow } = require('electron') as typeof import('electron');
    const win = BrowserWindow.getFocusedWindow() ?? undefined;
    const save = await dialog.showSaveDialog(win as never, {
      title: 'Save PDF',
      defaultPath: 'receipt.pdf',
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (save.canceled || !save.filePath) return { canceled: true, message: 'Cancelled' };
    const fs = require('fs') as typeof import('fs');
    fs.writeFileSync(save.filePath, buffer);
    return { canceled: false, path: save.filePath, message: `PDF saved to ${save.filePath}` };
  } catch (err) {
    return { canceled: false, message: `PDF generation failed: ${(err as Error).message}` };
  }
}
