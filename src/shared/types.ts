// Shared types used by both Electron main process and React renderer.
// This file is the single source of truth for the IPC contract.

// ---------- Enumerations ----------

export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Other';
export type PaymentStatus = 'pending' | 'partial' | 'paid';
export type BookingStatus = 'booked' | 'delivered' | 'cancelled';

// ---------- Entities ----------

export interface Party {
  id: number;
  name: string;
  mobile: string;
  address: string;
  archived: number; // 0 | 1
  created_at: string;
}

export interface Truck {
  id: number;
  number: string;
  owner_name: string;
  owner_mobile: string;
  archived: number;
  created_at: string;
}

export interface Driver {
  id: number;
  name: string;
  mobile: string;
  truck_id: number | null;
  archived: number;
  created_at: string;
}

export interface Booking {
  id: number;
  receipt_no: string;
  booking_date: string; // yyyy-MM-dd
  status: BookingStatus;
  // Party snapshot
  party_id: number | null;
  party_name: string;
  party_mobile: string;
  party_address: string;
  // Truck snapshot
  truck_id: number | null;
  truck_number: string;
  truck_owner_name: string;
  truck_owner_mobile: string;
  // Driver snapshot
  driver_id: number | null;
  driver_name: string;
  driver_mobile: string;
  // Transport
  loading_location: string;
  unloading_location: string;
  goods_description: string;
  quantity: string;
  /** Receipt: पाने वाले श्री (consignee) */
  receiver_name: string;
  /** Receipt: दाग (marks/brand on goods) */
  goods_marks: string;
  /** Receipt: रेट (rate per unit, integer paise) */
  rate_paise: number;
  /** Receipt header box "L" (serial) */
  l_value: string;
  /** Receipt header box "W" (serial) */
  w_value: string;
  // Money (all amounts in integer paise)
  freight_paise: number;
  /** Receipt किराया box: बीमा */
  insurance_paise: number;
  /** Receipt किराया box: मंडी खर्च */
  mandi_charges_paise: number;
  /** Receipt किराया box: फोम पत्र */
  foam_charges_paise: number;
  other_charges_paise: number;
  commission_paise: number;
  total_payable_paise: number; // freight + insurance + mandi + foam + other (commission NEVER included)
  paid_paise: number; // sum of payments
  balance_paise: number; // total_payable - paid
  payment_status: PaymentStatus;
  remarks: string;
  archived: number; // soft delete flag
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: number;
  booking_id: number;
  paid_at: string; // yyyy-MM-dd
  amount_paise: number;
  method: PaymentMethod;
  remarks: string;
  created_at: string;
}

// ---------- Inputs ----------

export interface PartyInput {
  name: string;
  mobile?: string;
  address?: string;
}

export interface TruckInput {
  number: string;
  owner_name?: string;
  owner_mobile?: string;
}

export interface DriverInput {
  name: string;
  mobile?: string;
  truck_id?: number | null;
}

export interface BookingInput {
  booking_date: string; // yyyy-MM-dd
  status?: BookingStatus;
  party_id?: number | null;
  party_name: string;
  party_mobile?: string;
  party_address?: string;
  truck_id?: number | null;
  truck_number: string;
  truck_owner_name?: string;
  truck_owner_mobile?: string;
  driver_id?: number | null;
  driver_name?: string;
  driver_mobile?: string;
  loading_location?: string;
  unloading_location?: string;
  goods_description?: string;
  quantity?: string;
  receiver_name?: string;
  goods_marks?: string;
  rate_paise?: number;
  /** Receipt header box "L" */
  l_value?: string;
  /** Receipt header box "W" */
  w_value?: string;
  freight_paise: number;
  insurance_paise?: number;
  mandi_charges_paise?: number;
  foam_charges_paise?: number;
  other_charges_paise?: number;
  commission_paise?: number;
  /** Advance received at booking time. Creates a Payment record. Only used on create. */
  advance_paise?: number;
  advance_method?: PaymentMethod;
  remarks?: string;
}

export interface PaymentInput {
  booking_id: number;
  paid_at: string;
  amount_paise: number;
  method: PaymentMethod;
  remarks?: string;
}

// ---------- Queries / results ----------

export interface BookingQuery {
  search?: string; // matches receipt_no / party / truck / driver
  from?: string; // yyyy-MM-dd
  to?: string; // yyyy-MM-dd
  /** Exact/startsWith match on the ticket's "L" serial box */
  l?: string;
  /** Exact/startsWith match on the ticket's "W" serial box */
  w?: string;
  /** Dedicated "ट्रक नं." filter (prefix match) */
  truck?: string;
  /** Dedicated "No." / receipt number filter (prefix match) */
  receipt_no?: string;
  payment_status?: PaymentStatus | '';
  includeArchived?: boolean;
  sort_by?: 'booking_date' | 'receipt_no' | 'party_name' | 'freight_paise' | 'commission_paise' | 'balance_paise';
  sort_dir?: 'asc' | 'desc';
  page?: number; // 1-based
  page_size?: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface DashboardStats {
  total_bookings: number;
  today_bookings: number;
  month_bookings: number;
  total_freight_paise: number;
  total_commission_paise: number;
  pending_amount_paise: number; // outstanding across unpaid bookings
  received_amount_paise: number; // sum of all payments
  recent_bookings: Booking[];
  recent_payments: (Payment & { party_name: string; receipt_no: string })[];
  monthly_bookings: { month: string; count: number; freight_paise: number; commission_paise: number }[];
}

export interface PartyHistory {
  party: Party;
  bookings: Booking[];
  total_freight_paise: number;
  total_commission_paise: number;
  outstanding_paise: number;
}

export interface TruckHistory {
  truck: Truck;
  bookings: Booking[];
  total_freight_paise: number;
  outstanding_paise: number;
}

export interface DriverHistory {
  driver: Driver;
  bookings: Booking[];
  total_freight_paise: number;
}

// ---------- Reports ----------

export type ReportType =
  | 'daily_bookings'
  | 'weekly_bookings'
  | 'monthly_bookings'
  | 'yearly_bookings'
  | 'commission'
  | 'freight'
  | 'payments'
  | 'pending'
  | 'party_wise'
  | 'truck_wise';

export interface ReportQuery {
  type: ReportType;
  from: string; // yyyy-MM-dd
  to: string; // yyyy-MM-dd
}

export interface ReportRow {
  [key: string]: string | number | null;
}

export interface ReportResult {
  type: ReportType;
  from: string;
  to: string;
  columns: { key: string; label: string; align?: 'left' | 'right' }[];
  rows: ReportRow[];
  totals: { [key: string]: number };
  title: string;
}

// ---------- Settings ----------

export type PaperSize = 'A4' | 'A5' | 'Letter' | 'Ticket' | 'custom';

export interface Settings {
  business_name: string;
  /** English company name printed on the receipt header (MAHARASHTRA HARIYANA TRANSPORT CO.) */
  business_name_en: string;
  business_address: string;
  business_contact: string;
  /** Pan No. printed on the receipt's yellow band */
  pan_no: string;
  /** Handwritten "W" serial in the L/W/No. header box */
  lw_serial: string;
  receipt_prefix: string;
  receipt_next: number;
  receipt_padding: number;
  paper_size: PaperSize;
  paper_width_mm: number; // used when paper_size = custom
  paper_height_mm: number;
  landscape: number; // 0 | 1
  margin_top_mm: number;
  margin_right_mm: number;
  margin_bottom_mm: number;
  margin_left_mm: number;
  default_printer: string; // deviceName or '' = system default
  default_copies: number;
  receipt_footer: string;
  currency_symbol: string;
  date_format: string; // 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY'
  show_commission_on_receipt: number; // 0 | 1
  show_amount_in_words: number; // 0 | 1
  /** 'full' = complete receipt (Mode A), 'overlay' = only variable values for pre-printed stationery (Mode B) */
  print_mode: 'full' | 'overlay';
  /** Mode B: horizontal calibration offset in mm (can be negative) */
  overlay_offset_x_mm: number;
  /** Mode B: vertical calibration offset in mm (can be negative) */
  overlay_offset_y_mm: number;
  /** Mode B: print scale in percent (50–200) */
  overlay_scale_pct: number;
  /**
   * Per-printer calibration, JSON: { "<printer name>": { "x": mm, "y": mm, "scale": pct } }.
   * When the printer used for a Mode B print has an entry here it overrides the
   * global overlay_offset_* / overlay_scale_pct values above.
   */
  calib_map: string;
  auto_backup_daily: number; // 0 | 1
  backup_on_exit: number; // 0 | 1
  backup_dir: string; // '' = default userData/backups
  backup_keep: number; // number of backups to retain (0 = keep all)
}

// ---------- Backup ----------

export interface BackupFile {
  name: string;
  path: string;
  size_bytes: number;
  modified_at: string;
}

export interface BackupResult {
  ok: boolean;
  path?: string;
  message: string;
}

export interface ValidateResult {
  ok: boolean;
  message: string;
}

// ---------- Printing ----------

export interface PrinterInfo {
  name: string;
  displayName: string;
  description: string;
  status: number;
  isDefault: boolean;
}

export interface PrintPageOptions {
  /** Printer device name; '' or undefined = system default */
  device_name?: string;
  silent?: boolean;
  copies?: number;
  landscape?: boolean;
  /** paper in mm */
  paper_width_mm?: number;
  paper_height_mm?: number;
  /** 0=default, 1=none, 2=minimum, 3=custom */
  margins_type?: 0 | 1 | 2 | 3;
  margin_top_mm?: number;
  margin_right_mm?: number;
  margin_bottom_mm?: number;
  margin_left_mm?: number;
  print_background?: boolean;
}

export interface PrintResult {
  success: boolean;
  message: string;
}

export interface PdfOptions {
  paper_width_mm?: number;
  paper_height_mm?: number;
  landscape?: boolean;
  margin_top_mm?: number;
  margin_right_mm?: number;
  margin_bottom_mm?: number;
  margin_left_mm?: number;
  print_background?: boolean;
}

export interface PdfResult {
  canceled: boolean;
  path?: string;
  message: string;
}

// ---------- Audit ----------

export interface AuditLog {
  id: number;
  action: string;
  entity: string;
  entity_id: string;
  details: string;
  created_at: string;
}

// ---------- The full API exposed on window.api ----------

export interface IpcApi {
  settings: {
    getAll(): Promise<Settings>;
    update(patch: Partial<Settings>): Promise<Settings>;
  };
  parties: {
    list(opts?: { search?: string; includeArchived?: boolean }): Promise<Party[]>;
    get(id: number): Promise<Party | null>;
    create(input: PartyInput): Promise<Party>;
    update(id: number, input: PartyInput): Promise<Party>;
    archive(id: number): Promise<void>;
    restore(id: number): Promise<void>;
    history(id: number): Promise<PartyHistory>;
  };
  trucks: {
    list(opts?: { search?: string; includeArchived?: boolean }): Promise<Truck[]>;
    get(id: number): Promise<Truck | null>;
    create(input: TruckInput): Promise<Truck>;
    update(id: number, input: TruckInput): Promise<Truck>;
    archive(id: number): Promise<void>;
    restore(id: number): Promise<void>;
    history(id: number): Promise<TruckHistory>;
  };
  drivers: {
    list(opts?: { search?: string; includeArchived?: boolean }): Promise<Driver[]>;
    get(id: number): Promise<Driver | null>;
    create(input: DriverInput): Promise<Driver>;
    update(id: number, input: DriverInput): Promise<Driver>;
    archive(id: number): Promise<void>;
    restore(id: number): Promise<void>;
    history(id: number): Promise<DriverHistory>;
  };
  bookings: {
    list(query?: BookingQuery): Promise<Paged<Booking>>;
    get(id: number): Promise<Booking | null>;
    getByReceipt(receiptNo: string): Promise<Booking | null>;
    /** Preview the next receipt number without consuming it */
    previewReceiptNo(): Promise<string>;
    create(input: BookingInput): Promise<Booking>;
    update(id: number, input: BookingInput): Promise<Booking>;
    archive(id: number): Promise<void>;
    restore(id: number): Promise<void>;
  };
  payments: {
    forBooking(bookingId: number): Promise<Payment[]>;
    create(input: PaymentInput): Promise<{ payment: Payment; booking: Booking }>;
    remove(id: number): Promise<Booking>;
    /** Bookings that still have an outstanding balance */
    pending(): Promise<Booking[]>;
  };
  dashboard: {
    stats(): Promise<DashboardStats>;
  };
  reports: {
    run(query: ReportQuery): Promise<ReportResult>;
  };
  backup: {
    now(destDir?: string): Promise<BackupResult>;
    list(): Promise<BackupFile[]>;
    validate(path: string): Promise<ValidateResult>;
    restore(path: string): Promise<BackupResult>;
    revealFolder(): Promise<void>;
    revealFile(path: string): Promise<void>;
  };
  print: {
    printers(): Promise<PrinterInfo[]>;
    page(options: PrintPageOptions): Promise<PrintResult>;
    pdf(options: PdfOptions): Promise<PdfResult>;
  };
  dialogs: {
    pickFolder(title?: string): Promise<string | null>;
    pickFile(filters: { name: string; extensions: string[] }[], title?: string): Promise<string | null>;
  };
  app: {
    version(): Promise<string>;
    userDataPath(): Promise<string>;
    backupsPath(): Promise<string>;
  };
  audit: {
    list(limit?: number): Promise<AuditLog[]>;
  };
}

declare global {
  interface Window {
    api: IpcApi;
  }
}
