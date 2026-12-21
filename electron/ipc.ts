import { BrowserWindow, dialog, ipcMain, shell } from 'electron';
import type { IpcApi, PdfOptions, PrintPageOptions, Settings } from '../src/shared/types';
import * as settingsRepo from './repos/settings';
import * as partiesRepo from './repos/parties';
import * as trucksRepo from './repos/trucks';
import * as driversRepo from './repos/drivers';
import * as bookingsRepo from './repos/bookings';
import * as paymentsRepo from './repos/payments';
import * as dashboardRepo from './repos/dashboard';
import * as reportsRepo from './repos/reports';
import * as auditRepo from './repos/audit';
import * as backupSvc from './services/backup';
import * as printerSvc from './services/printer';

/** Wrap a handler so every failure surfaces as a clean Error message in the renderer. */
function handle(channel: string, fn: (...args: any[]) => unknown): void {
  ipcMain.handle(channel, async (_event, ...args) => {
    try {
      return await fn(...args);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(message);
    }
  });
}

/** Same as handle(), but the Electron event (sender/browserWindow) is passed first. */
function handleWithEvent(channel: string, fn: (event: Electron.IpcMainInvokeEvent, ...args: any[]) => unknown): void {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return await fn(event, ...args);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(message);
    }
  });
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}
function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return isFinite(n) ? n : fallback;
}
function bool(v: unknown): boolean {
  return v === true;
}

export function registerIpc(): void {
  // ---- Settings ----
  handle('settings:get', () => settingsRepo.getSettings());
  handle('settings:update', (patch: Partial<Settings>) => {
    if (!patch || typeof patch !== 'object') throw new Error('Invalid settings payload');
    const clean: Partial<Settings> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (typeof v === 'string' || typeof v === 'number') (clean as any)[k] = v;
    }
    return settingsRepo.updateSettings(clean);
  });

  // ---- Parties ----
  handle('parties:list', (opts) =>
    partiesRepo.listParties({
      search: str(opts?.search) || undefined,
      includeArchived: bool(opts?.includeArchived),
    })
  );
  handle('parties:get', (id) => partiesRepo.getParty(num(id)));
  handle('parties:create', (input) =>
    partiesRepo.createParty({
      name: str(input?.name),
      mobile: str(input?.mobile),
      address: str(input?.address),
    })
  );
  handle('parties:update', (id, input) =>
    partiesRepo.updateParty(num(id), {
      name: str(input?.name),
      mobile: str(input?.mobile),
      address: str(input?.address),
    })
  );
  handle('parties:archive', (id) => partiesRepo.archiveParty(num(id)));
  handle('parties:restore', (id) => partiesRepo.restoreParty(num(id)));
  handle('parties:history', (id) => partiesRepo.partyHistory(num(id)));

  // ---- Trucks ----
  handle('trucks:list', (opts) =>
    trucksRepo.listTrucks({
      search: str(opts?.search) || undefined,
      includeArchived: bool(opts?.includeArchived),
    })
  );
  handle('trucks:get', (id) => trucksRepo.getTruck(num(id)));
  handle('trucks:create', (input) =>
    trucksRepo.createTruck({
      number: str(input?.number),
      owner_name: str(input?.owner_name),
      owner_mobile: str(input?.owner_mobile),
    })
  );
  handle('trucks:update', (id, input) =>
    trucksRepo.updateTruck(num(id), {
      number: str(input?.number),
      owner_name: str(input?.owner_name),
      owner_mobile: str(input?.owner_mobile),
    })
  );
  handle('trucks:archive', (id) => trucksRepo.archiveTruck(num(id)));
  handle('trucks:restore', (id) => trucksRepo.restoreTruck(num(id)));
  handle('trucks:history', (id) => trucksRepo.truckHistory(num(id)));

  // ---- Drivers ----
  handle('drivers:list', (opts) =>
    driversRepo.listDrivers({
      search: str(opts?.search) || undefined,
      includeArchived: bool(opts?.includeArchived),
    })
  );
  handle('drivers:get', (id) => driversRepo.getDriver(num(id)));
  handle('drivers:create', (input) =>
    driversRepo.createDriver({
      name: str(input?.name),
      mobile: str(input?.mobile),
      truck_id: input?.truck_id ? num(input.truck_id) : null,
    })
  );
  handle('drivers:update', (id, input) =>
    driversRepo.updateDriver(num(id), {
      name: str(input?.name),
      mobile: str(input?.mobile),
      truck_id: input?.truck_id ? num(input.truck_id) : null,
    })
  );
  handle('drivers:archive', (id) => driversRepo.archiveDriver(num(id)));
  handle('drivers:restore', (id) => driversRepo.restoreDriver(num(id)));
  handle('drivers:history', (id) => driversRepo.driverHistory(num(id)));

  // ---- Bookings ----
  handle('bookings:list', (query) =>
    bookingsRepo.listBookings({
      search: str(query?.search) || undefined,
      from: str(query?.from) || undefined,
      to: str(query?.to) || undefined,
      payment_status: (str(query?.payment_status) || '') as any,
      includeArchived: bool(query?.includeArchived),
      sort_by: (str(query?.sort_by, 'booking_date') || 'booking_date') as any,
      sort_dir: str(query?.sort_dir, 'desc') === 'asc' ? 'asc' : 'desc',
      page: num(query?.page, 1) || 1,
      page_size: num(query?.page_size, 25) || 25,
    })
  );
  handle('bookings:get', (id) => bookingsRepo.getBooking(num(id)));
  handle('bookings:getByReceipt', (receiptNo) => bookingsRepo.getBookingByReceipt(str(receiptNo)));
  handle('bookings:previewReceiptNo', () => bookingsRepo.previewReceiptNo());
  handle('bookings:create', (input) => bookingsRepo.createBooking(sanitizeBookingInput(input)));
  handle('bookings:update', (id, input) =>
    bookingsRepo.updateBooking(num(id), sanitizeBookingInput(input))
  );
  handle('bookings:archive', (id) => bookingsRepo.archiveBooking(num(id)));
  handle('bookings:restore', (id) => bookingsRepo.restoreBooking(num(id)));

  // ---- Payments ----
  handle('payments:forBooking', (bookingId) => paymentsRepo.paymentsForBooking(num(bookingId)));
  handle('payments:create', (input) =>
    paymentsRepo.createPayment({
      booking_id: num(input?.booking_id),
      paid_at: str(input?.paid_at),
      amount_paise: num(input?.amount_paise),
      method: (str(input?.method, 'Cash') || 'Cash') as any,
      remarks: str(input?.remarks),
    })
  );
  handle('payments:remove', (id) => paymentsRepo.removePayment(num(id)));
  handle('payments:pending', () => paymentsRepo.pendingBookings());

  // ---- Dashboard / Reports / Audit ----
  handle('dashboard:stats', () => dashboardRepo.dashboardStats());
  handle('reports:run', (query) =>
    reportsRepo.runReport({
      type: str(query?.type) as any,
      from: str(query?.from),
      to: str(query?.to),
    })
  );
  handle('audit:list', (limit) => auditRepo.listAudit(num(limit, 100) || 100));

  // ---- Backup ----
  handle('backup:now', (destDir) => backupSvc.backupNow(str(destDir) || undefined));
  handle('backup:list', () => backupSvc.listBackups());
  handle('backup:validate', (p) => backupSvc.validateBackup(str(p)));
  handle('backup:restore', (p) => backupSvc.restoreBackup(str(p)));
  handle('backup:revealFolder', () => {
    const dir = backupSvc.backupDir();
    require('fs').mkdirSync(dir, { recursive: true });
    shell.openPath(dir);
  });
  handle('backup:revealFile', (p) => {
    const file = str(p);
    if (file && require('fs').existsSync(file)) shell.showItemInFolder(file);
  });

  // ---- Printing ----
  handleWithEvent('print:printers', async (event) => {
    const contents = event.sender;
    return printerSvc.listPrinters(contents);
  });
  handleWithEvent('print:page', async (event, opts: PrintPageOptions) => {
    const contents = event.sender;
    return printerSvc.printPage(contents, opts ?? {});
  });
  handleWithEvent('print:pdf', async (event, opts: PdfOptions) => {
    const contents = event.sender;
    return printerSvc.printPdf(contents, opts ?? {});
  });

  // ---- Dialogs ----
  handleWithEvent('dialogs:pickFolder', async (event, title) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? undefined;
    const res = await dialog.showOpenDialog(win as never, {
      title: str(title, 'Select folder'),
      properties: ['openDirectory', 'createDirectory'],
    });
    return res.canceled || !res.filePaths[0] ? null : res.filePaths[0];
  });
  handleWithEvent('dialogs:pickFile', async (event, filters, title) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? undefined;
    const res = await dialog.showOpenDialog(win as never, {
      title: str(title, 'Select file'),
      properties: ['openFile'],
      filters: Array.isArray(filters)
        ? filters.map((f: any) => ({ name: str(f?.name, 'Files'), extensions: f?.extensions ?? ['*'] }))
        : [{ name: 'All files', extensions: ['*'] }],
    });
    return res.canceled || !res.filePaths[0] ? null : res.filePaths[0];
  });

  // ---- App info ----
  handle('app:version', () => require('electron').app.getVersion());
  handle('app:userDataPath', () => require('electron').app.getPath('userData'));
  handle('app:backupsPath', () => backupSvc.backupDir());
}

function sanitizeBookingInput(input: any) {
  if (!input || typeof input !== 'object') throw new Error('Invalid booking payload');
  const int = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);
  return {
    booking_date: str(input.booking_date),
    status: (str(input.status, 'booked') || 'booked') as any,
    party_id: input.party_id ? num(input.party_id) : null,
    party_name: str(input.party_name),
    party_mobile: str(input.party_mobile),
    party_address: str(input.party_address),
    truck_id: input.truck_id ? num(input.truck_id) : null,
    truck_number: str(input.truck_number),
    truck_owner_name: str(input.truck_owner_name),
    truck_owner_mobile: str(input.truck_owner_mobile),
    driver_id: input.driver_id ? num(input.driver_id) : null,
    driver_name: str(input.driver_name),
    driver_mobile: str(input.driver_mobile),
    loading_location: str(input.loading_location),
    unloading_location: str(input.unloading_location),
    goods_description: str(input.goods_description),
    quantity: str(input.quantity),
    receiver_name: str(input.receiver_name),
    goods_marks: str(input.goods_marks),
    rate_paise: int(input.rate_paise),
    freight_paise: int(input.freight_paise),
    insurance_paise: int(input.insurance_paise),
    mandi_charges_paise: int(input.mandi_charges_paise),
    foam_charges_paise: int(input.foam_charges_paise),
    other_charges_paise: int(input.other_charges_paise),
    commission_paise: int(input.commission_paise),
    advance_paise: int(input.advance_paise),
    advance_method: (str(input.advance_method, 'Cash') || 'Cash') as any,
    remarks: str(input.remarks),
  };
}

// Keep the IpcApi type referenced so the contract stays checked.
export type IpcApiContract = IpcApi;
