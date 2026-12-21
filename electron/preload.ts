import { contextBridge, ipcRenderer } from 'electron';
import type { IpcApi, PdfOptions, PrintPageOptions, Settings } from '../src/shared/types';

function inv<T>(channel: string, ...args: unknown[]): Promise<T> {
  return ipcRenderer.invoke(channel, ...args) as Promise<T>;
}

const api: IpcApi = {
  settings: {
    getAll: () => inv('settings:get'),
    update: (patch: Partial<Settings>) => inv('settings:update', patch),
  },
  parties: {
    list: (opts) => inv('parties:list', opts),
    get: (id) => inv('parties:get', id),
    create: (input) => inv('parties:create', input),
    update: (id, input) => inv('parties:update', id, input),
    archive: (id) => inv('parties:archive', id),
    restore: (id) => inv('parties:restore', id),
    history: (id) => inv('parties:history', id),
  },
  trucks: {
    list: (opts) => inv('trucks:list', opts),
    get: (id) => inv('trucks:get', id),
    create: (input) => inv('trucks:create', input),
    update: (id, input) => inv('trucks:update', id, input),
    archive: (id) => inv('trucks:archive', id),
    restore: (id) => inv('trucks:restore', id),
    history: (id) => inv('trucks:history', id),
  },
  drivers: {
    list: (opts) => inv('drivers:list', opts),
    get: (id) => inv('drivers:get', id),
    create: (input) => inv('drivers:create', input),
    update: (id, input) => inv('drivers:update', id, input),
    archive: (id) => inv('drivers:archive', id),
    restore: (id) => inv('drivers:restore', id),
    history: (id) => inv('drivers:history', id),
  },
  bookings: {
    list: (query) => inv('bookings:list', query),
    get: (id) => inv('bookings:get', id),
    getByReceipt: (receiptNo) => inv('bookings:getByReceipt', receiptNo),
    previewReceiptNo: () => inv('bookings:previewReceiptNo'),
    create: (input) => inv('bookings:create', input),
    update: (id, input) => inv('bookings:update', id, input),
    archive: (id) => inv('bookings:archive', id),
    restore: (id) => inv('bookings:restore', id),
  },
  payments: {
    forBooking: (bookingId) => inv('payments:forBooking', bookingId),
    create: (input) => inv('payments:create', input),
    remove: (id) => inv('payments:remove', id),
    pending: () => inv('payments:pending'),
  },
  dashboard: {
    stats: () => inv('dashboard:stats'),
  },
  reports: {
    run: (query) => inv('reports:run', query),
  },
  backup: {
    now: (destDir) => inv('backup:now', destDir),
    list: () => inv('backup:list'),
    validate: (path) => inv('backup:validate', path),
    restore: (path) => inv('backup:restore', path),
    revealFolder: () => inv('backup:revealFolder'),
    revealFile: (path) => inv('backup:revealFile', path),
  },
  print: {
    printers: () => inv('print:printers'),
    page: (options: PrintPageOptions) => inv('print:page', options),
    pdf: (options: PdfOptions) => inv('print:pdf', options),
  },
  dialogs: {
    pickFolder: (title) => inv('dialogs:pickFolder', title),
    pickFile: (filters, title) => inv('dialogs:pickFile', filters, title),
  },
  app: {
    version: () => inv('app:version'),
    userDataPath: () => inv('app:userDataPath'),
    backupsPath: () => inv('app:backupsPath'),
  },
  audit: {
    list: (limit) => inv('audit:list', limit),
  },
};

contextBridge.exposeInMainWorld('api', api);
