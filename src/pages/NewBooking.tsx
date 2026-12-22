import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Printer, ReceiptText, RotateCcw, Save } from 'lucide-react';
import { api, errMessage } from '../lib/api';
import type { Booking, BookingInput, BookingStatus, Party, PaymentMethod, Truck } from '../shared/types';
import {
  formatMoney,
  isValidAmount,
  isValidMobile,
  paiseToInput,
  toPaise,
  today,
} from '../shared/format';
import { Button, Field, Input, PageHeader, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/Confirm';

/**
 * New / Edit Booking form.
 *
 * Field order follows the original ticket (§7 of the receipt spec):
 *   1. ट्रक नं.  → 2. दिनांक → 3. भेजने वाले श्री · पाने वाले श्री
 *   4. कहां से · कहां तक → 5. मो. नं. → 6. माल की जात → 7. किराया → 8. generate/print
 *
 * Only inputs that map to handwritten/variable areas of the printed ticket are
 * shown. Non-ticket fields (status, party address/mobile, owner/driver names,
 * commission, remarks) are NOT rendered, but they are still carried in state so
 * editing an existing booking never wipes stored data. They remain available to
 * reports/payment tracking through the database.
 */
interface Form {
  booking_date: string;
  status: BookingStatus;
  party_id: number | null;
  party_name: string;
  party_mobile: string;
  party_address: string;
  truck_id: number | null;
  truck_number: string;
  truck_owner_name: string;
  truck_owner_mobile: string;
  driver_id: number | null;
  driver_name: string;
  driver_mobile: string;
  loading_location: string;
  unloading_location: string;
  goods_description: string;
  goods_marks: string;
  quantity: string;
  rate: string; // rupees per unit (receipt: रेट)
  freight: string; // rupees (receipt: भाड़ा)
  insurance: string; // rupees (receipt: बीमा)
  mandi_charges: string; // rupees (receipt: मंडी खर्च)
  foam_charges: string; // rupees (receipt: फोम पत्र)
  other_charges: string; // rupees (legacy bookings only)
  commission: string; // rupees — never shown; kept so edits preserve it
  advance: string; // rupees (create only) — receipt: एडवांस
  advance_method: PaymentMethod;
  remarks: string;
  receiver_name: string; // receipt: पाने वाले श्री
  l_value: string; // receipt: L serial box
  w_value: string; // receipt: W serial box
}

function emptyForm(): Form {
  return {
    booking_date: today(),
    status: 'booked',
    party_id: null,
    party_name: '',
    party_mobile: '',
    party_address: '',
    truck_id: null,
    truck_number: '',
    truck_owner_name: '',
    truck_owner_mobile: '',
    driver_id: null,
    driver_name: '',
    driver_mobile: '',
    loading_location: '',
    unloading_location: '',
    goods_description: '',
    goods_marks: '',
    quantity: '',
    rate: '',
    freight: '0',
    insurance: '',
    mandi_charges: '',
    foam_charges: '',
    other_charges: '',
    commission: '',
    advance: '',
    advance_method: 'Cash',
    remarks: '',
    receiver_name: '',
    l_value: '',
    w_value: '',
  };
}

function fromBooking(b: Booking): Form {
  return {
    booking_date: b.booking_date,
    status: b.status,
    party_id: b.party_id,
    party_name: b.party_name,
    party_mobile: b.party_mobile,
    party_address: b.party_address,
    truck_id: b.truck_id,
    truck_number: b.truck_number,
    truck_owner_name: b.truck_owner_name,
    truck_owner_mobile: b.truck_owner_mobile,
    driver_id: b.driver_id,
    driver_name: b.driver_name,
    driver_mobile: b.driver_mobile,
    loading_location: b.loading_location,
    unloading_location: b.unloading_location,
    goods_description: b.goods_description,
    goods_marks: b.goods_marks,
    quantity: b.quantity,
    rate: paiseToInput(b.rate_paise),
    freight: paiseToInput(b.freight_paise) || '0',
    insurance: paiseToInput(b.insurance_paise),
    mandi_charges: paiseToInput(b.mandi_charges_paise),
    foam_charges: paiseToInput(b.foam_charges_paise),
    other_charges: paiseToInput(b.other_charges_paise),
    commission: paiseToInput(b.commission_paise),
    advance: '',
    advance_method: 'Cash',
    remarks: b.remarks,
    receiver_name: b.receiver_name,
    l_value: b.l_value || '',
    w_value: b.w_value || '',
  };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="mb-4 text-base font-semibold text-slate-900">{title}</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default function NewBooking() {
  const { id } = useParams();
  const editId = id ? Number(id) : null;
  const isEdit = editId !== null && !Number.isNaN(editId);

  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const [form, setForm] = useState<Form>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [parties, setParties] = useState<Party[]>([]);
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [receiptNo, setReceiptNo] = useState('');
  const [receivedPaise, setReceivedPaise] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const initialForm = useRef<Form>(emptyForm());

  // Load master data, plus the booking (edit) or the receipt preview (create).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [ps, ts] = await Promise.all([
          api.parties.list({ includeArchived: false }),
          api.trucks.list({ includeArchived: false }),
        ]);
        if (cancelled) return;
        setParties(ps);
        setTrucks(ts);

        if (isEdit && editId !== null) {
          const b = await api.bookings.get(editId);
          if (cancelled) return;
          if (!b) {
            toast.error('Booking not found');
            navigate('/bookings');
            return;
          }
          const f = fromBooking(b);
          setForm(f);
          initialForm.current = f;
          setReceiptNo(b.receipt_no);
          const pays = await api.payments.forBooking(b.id);
          if (cancelled) return;
          setReceivedPaise(pays.reduce((sum, p) => sum + p.amount_paise, 0));
        } else {
          const preview = await api.bookings.previewReceiptNo();
          if (cancelled) return;
          setReceiptNo(preview);
        }
      } catch (e) {
        if (!cancelled) toast.error(errMessage(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /** Patch form fields and clear any errors belonging to them. */
  const update = (patch: Partial<Form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setDirty(true);
    setErrors((prev) => {
      const keys = Object.keys(patch);
      if (!keys.some((k) => prev[k])) return prev;
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });
  };

  const onPartyChange = (value: string) => {
    const match = parties.find((p) => p.name.trim().toLowerCase() === value.trim().toLowerCase());
    update({
      party_name: value,
      party_id: match ? match.id : null,
      ...(match ? { party_mobile: match.mobile, party_address: match.address } : {}),
    });
  };

  const onTruckChange = (value: string) => {
    const match = trucks.find((t) => t.number.trim().toLowerCase() === value.trim().toLowerCase());
    update({
      truck_number: value.toUpperCase(),
      truck_id: match ? match.id : null,
      ...(match ? { truck_owner_name: match.owner_name, truck_owner_mobile: match.owner_mobile } : {}),
    });
  };

  // ---------- live calculations ----------
  const freightPaise = toPaise(form.freight);
  const otherPaise = toPaise(form.other_charges);
  const insurancePaise = toPaise(form.insurance);
  const mandiPaise = toPaise(form.mandi_charges);
  const foamPaise = toPaise(form.foam_charges);
  const commissionPaise = toPaise(form.commission);
  const totalPayablePaise = freightPaise + otherPaise + insurancePaise + mandiPaise + foamPaise;
  const advancePaise = toPaise(form.advance);
  const paidPaise = isEdit ? receivedPaise : advancePaise;
  const balancePaise = totalPayablePaise - paidPaise;

  // ---------- validation ----------
  function validate(): string | null {
    const errs: Record<string, string> = {};
    const amountMsg = 'Enter a valid amount (e.g. 15000 or 15000.50)';

    if (!form.party_name.trim()) errs.party_name = 'Sender (भेजने वाले श्री) is required';
    if (!form.truck_number.trim()) errs.truck_number = 'Truck number (ट्रक नं.) is required';

    if (!form.booking_date || !DATE_RE.test(form.booking_date) || Number.isNaN(Date.parse(form.booking_date))) {
      errs.booking_date = 'A valid booking date (दिनांक) is required';
    }

    if (!form.freight.trim()) errs.freight = 'Freight (भाड़ा) is required';
    else if (!isValidAmount(form.freight)) errs.freight = amountMsg;

    if (!isValidAmount(form.insurance)) errs.insurance = amountMsg;
    if (!isValidAmount(form.mandi_charges)) errs.mandi_charges = amountMsg;
    if (!isValidAmount(form.foam_charges)) errs.foam_charges = amountMsg;
    if (!isValidAmount(form.rate)) errs.rate = amountMsg;
    if (!isEdit && !isValidAmount(form.advance)) errs.advance = amountMsg;

    const mobileMsg = 'Enter a valid 10-digit mobile number';
    if (!isValidMobile(form.truck_owner_mobile)) errs.truck_owner_mobile = mobileMsg;
    if (!isValidMobile(form.driver_mobile)) errs.driver_mobile = mobileMsg;

    setErrors(errs);
    return Object.values(errs)[0] ?? null;
  }

  // ---------- save ----------
  type SaveMode = 'save' | 'receipt' | 'print';

  async function save(mode: SaveMode) {
    if (saving) return;
    const firstError = validate();
    if (firstError) {
      toast.error(firstError);
      return;
    }

    const input: BookingInput = {
      booking_date: form.booking_date,
      status: form.status,
      party_id: form.party_id,
      party_name: form.party_name.trim(),
      party_mobile: form.party_mobile.trim(),
      party_address: form.party_address.trim(),
      truck_id: form.truck_id,
      truck_number: form.truck_number.trim().toUpperCase(),
      truck_owner_name: form.truck_owner_name.trim(),
      truck_owner_mobile: form.truck_owner_mobile.trim(),
      driver_id: form.driver_id,
      driver_name: form.driver_name.trim(),
      driver_mobile: form.driver_mobile.trim(),
      loading_location: form.loading_location.trim(),
      unloading_location: form.unloading_location.trim(),
      goods_description: form.goods_description.trim(),
      goods_marks: form.goods_marks.trim(),
      quantity: form.quantity.trim(),
      rate_paise: toPaise(form.rate),
      freight_paise: freightPaise,
      insurance_paise: insurancePaise,
      mandi_charges_paise: mandiPaise,
      foam_charges_paise: foamPaise,
      other_charges_paise: otherPaise,
      commission_paise: commissionPaise,
      receiver_name: form.receiver_name.trim(),
      remarks: form.remarks.trim(),
      l_value: form.l_value.trim(),
      w_value: form.w_value.trim(),
    };

    if (!isEdit) {
      input.advance_paise = advancePaise;
      if (advancePaise > 0) input.advance_method = form.advance_method;
    }

    setSaving(true);
    try {
      const saved: Booking = isEdit && editId !== null
        ? await api.bookings.update(editId, input)
        : await api.bookings.create(input);
      setDirty(false);
      toast.success('Booking saved');
      if (mode === 'receipt') {
        navigate(`/receipt/${saved.id}`);
      } else if (mode === 'print') {
        navigate(`/receipt/${saved.id}?print=1`);
      } else if (!isEdit) {
        // Stay on a fresh form after creating
        const fresh = emptyForm();
        setForm(fresh);
        initialForm.current = fresh;
        setErrors({});
        try {
          setReceiptNo(await api.bookings.previewReceiptNo());
        } catch {
          /* preview is a nicety — ignore */
        }
      }
    } catch (e) {
      // Keep the user's input — never clear the form on error.
      toast.error(errMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function resetForm() {
    if (dirty) {
      const ok = await confirm({
        title: 'Reset form?',
        message: 'All unsaved changes will be discarded.',
        confirmLabel: 'Reset',
      });
      if (!ok) return;
    }
    const base = isEdit ? initialForm.current : emptyForm();
    setForm({ ...base });
    setErrors({});
    setDirty(false);
  }

  /** Back/Home must never silently discard typed values. */
  async function leave(where: 'back' | 'home') {
    if (dirty) {
      const ok = await confirm({
        title: 'Discard unsaved changes?',
        message: 'This ticket has changes that have not been saved yet.',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep editing',
      });
      if (!ok) return;
    }
    if (where === 'home') navigate('/');
    else if (window.history.length > 1) navigate(-1);
    else navigate('/');
  }

  if (loading) {
    return (
      <div>
        <PageHeader
          title={isEdit ? 'Edit Booking' : 'New Booking'}
          onBack={() => void leave('back')}
          onHome={() => void leave('home')}
        />
        <Spinner label="Loading booking…" />
      </div>
    );
  }

  return (
    <div className="pb-6">
      <PageHeader
        title={isEdit ? 'Edit Booking' : 'New Booking'}
        subtitle={isEdit ? `Receipt ${receiptNo}` : 'Fields follow the printed ticket order'}
        onBack={() => void leave('back')}
        onHome={() => void leave('home')}
      />

      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save('save');
        }}
      >
        {/* 1-2. ट्रक नं. + दिनांक (+ No. preview) */}
        <Section title="1-2 · Truck & Date (ट्रक नं. · दिनांक)">
          <Field
            label="Truck Number — ट्रक नं."
            required
            error={errors.truck_number}
            hint="Choose an existing truck or type a new number"
          >
            <Input
              list="dl-trucks"
              value={form.truck_number}
              onChange={(e) => onTruckChange(e.target.value)}
              placeholder="e.g. MH12AB1234"
              autoComplete="off"
              className="uppercase"
            />
            <datalist id="dl-trucks">
              {trucks.map((t) => (
                <option key={t.id} value={t.number} />
              ))}
            </datalist>
          </Field>
          <Field label="Booking Date — दिनांक" required error={errors.booking_date}>
            <Input
              type="date"
              value={form.booking_date}
              onChange={(e) => update({ booking_date: e.target.value })}
            />
          </Field>
          <Field
            label="Receipt No — No."
            hint={isEdit ? undefined : 'Preview only — will be assigned on save'}
            className="md:col-span-2 md:max-w-xs"
          >
            <Input value={receiptNo} readOnly disabled placeholder="Will be assigned" />
          </Field>
          <Field label="L (serial)" hint="Top-right L box of the ticket">
            <Input
              value={form.l_value}
              onChange={(e) => update({ l_value: e.target.value })}
              placeholder="e.g. 15035"
            />
          </Field>
          <Field label="W (serial)" hint="Top-right W box of the ticket">
            <Input
              value={form.w_value}
              onChange={(e) => update({ w_value: e.target.value })}
              placeholder="e.g. 15035."
            />
          </Field>
        </Section>

        {/* 3. भेजने वाले श्री / पाने वाले श्री */}
        <Section title="3 · Sender & Receiver (भेजने वाले श्री · पाने वाले श्री)">
          <Field
            label="Sender — भेजने वाले श्री"
            required
            error={errors.party_name}
            hint="Pick an existing party or type a new one"
          >
            <Input
              list="dl-parties"
              value={form.party_name}
              onChange={(e) => onPartyChange(e.target.value)}
              placeholder="Start typing or choose from list"
              autoComplete="off"
            />
            <datalist id="dl-parties">
              {parties.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
          </Field>
          <Field label="Receiver — पाने वाले श्री">
            <Input
              value={form.receiver_name}
              onChange={(e) => update({ receiver_name: e.target.value })}
              placeholder="Consignee name"
            />
          </Field>
        </Section>

        {/* 4. कहां से / कहां तक */}
        <Section title="4 · Loading & Unloading (कहां से · कहां तक)">
          <Field label="Loading — कहां से">
            <Input
              value={form.loading_location}
              onChange={(e) => update({ loading_location: e.target.value })}
              placeholder="Place of loading"
            />
          </Field>
          <Field label="Unloading — कहां तक">
            <Input
              value={form.unloading_location}
              onChange={(e) => update({ unloading_location: e.target.value })}
              placeholder="Place of unloading"
            />
          </Field>
        </Section>

        {/* 5. मो. नं. */}
        <Section title="5 · Mobile Numbers (मो. नं.)">
          <Field
            label="Truck Owner — मोटार मालिक मो.नं."
            error={errors.truck_owner_mobile}
            hint="Auto-filled when a known truck is chosen"
          >
            <Input
              type="tel"
              inputMode="tel"
              value={form.truck_owner_mobile}
              onChange={(e) => update({ truck_owner_mobile: e.target.value })}
              placeholder="9876543210"
            />
          </Field>
          <Field label="Driver — ड्रायवर का मो.नं." error={errors.driver_mobile}>
            <Input
              type="tel"
              inputMode="tel"
              value={form.driver_mobile}
              onChange={(e) => update({ driver_mobile: e.target.value })}
              placeholder="9876543210"
            />
          </Field>
        </Section>

        {/* 6. माल की जात */}
        <Section title="6 · Goods (माल की जात)">
          <Field label="Goods Type — माल की जात">
            <Input
              value={form.goods_description}
              onChange={(e) => update({ goods_description: e.target.value })}
              placeholder="e.g. केला, संतरा, Steel coils"
            />
          </Field>
          <Field label="Marks — दाग">
            <Input
              value={form.goods_marks}
              onChange={(e) => update({ goods_marks: e.target.value })}
              placeholder="Brand / marks on goods"
            />
          </Field>
          <Field label="Weight — वजन">
            <Input
              value={form.quantity}
              onChange={(e) => update({ quantity: e.target.value })}
              placeholder="e.g. 144"
            />
          </Field>
          <Field label="Rate — रेट (₹ per unit)" error={errors.rate}>
            <Input
              inputMode="decimal"
              value={form.rate}
              onChange={(e) => update({ rate: e.target.value })}
              placeholder="0"
            />
          </Field>
        </Section>

        {/* 7. किराया box */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            7 · किराया (Freight & Charges)
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Freight — भाड़ा (₹)" required error={errors.freight}>
              <Input
                inputMode="decimal"
                value={form.freight}
                onChange={(e) => update({ freight: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Insurance — बीमा (₹)" error={errors.insurance}>
              <Input
                inputMode="decimal"
                value={form.insurance}
                onChange={(e) => update({ insurance: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Mandi Charge — मंडी खर्च (₹)" error={errors.mandi_charges}>
              <Input
                inputMode="decimal"
                value={form.mandi_charges}
                onChange={(e) => update({ mandi_charges: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Foam Sheet Charge — फोम पत्र (₹)" error={errors.foam_charges}>
              <Input
                inputMode="decimal"
                value={form.foam_charges}
                onChange={(e) => update({ foam_charges: e.target.value })}
                placeholder="0"
              />
            </Field>
            {isEdit && form.other_charges !== '' && (
              <Field label="Other Charges (₹) — legacy" error={errors.other_charges}>
                <Input
                  inputMode="decimal"
                  value={form.other_charges}
                  onChange={(e) => update({ other_charges: e.target.value })}
                  placeholder="0"
                />
              </Field>
            )}

            {isEdit ? (
              <Field label="Total Received (₹)" hint="Recorded payments — manage on the Payments page">
                <Input readOnly disabled value={paiseToInput(receivedPaise) || '0'} />
              </Field>
            ) : (
              <Field label="Advance — एडवांस (₹)" error={errors.advance}>
                <Input
                  inputMode="decimal"
                  value={form.advance}
                  onChange={(e) => update({ advance: e.target.value })}
                  placeholder="0"
                />
              </Field>
            )}
          </div>

          {/* Live calculation summary */}
          <div className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-green-200 bg-green-50 p-5 sm:grid-cols-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-green-800">Total Payable</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {formatMoney(totalPayablePaise)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">भाड़ा + किराया charges</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-green-800">
                {isEdit ? 'Total Received' : 'Advance — एडवांस'}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {formatMoney(paidPaise)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {isEdit ? 'Sum of recorded payments' : 'Collected at booking time'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-green-800">
                Balance — TO PAY
              </p>
              <p
                className={`mt-1 text-2xl font-semibold tabular-nums ${
                  balancePaise > 0 ? 'text-red-600' : 'text-green-700'
                }`}
              >
                {formatMoney(balancePaise)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Printed on the TO PAY band</p>
            </div>
          </div>
        </section>

        {/* 8. Generate & print */}
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-base font-semibold text-slate-900">8 · Generate &amp; Print</h2>
          <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={saving}>
            <Save size={16} />
            Save Booking
          </Button>
          <Button type="button" variant="secondary" disabled={saving} onClick={() => void save('receipt')}>
            <ReceiptText size={16} />
            Save &amp; Generate Receipt
          </Button>
          <Button type="button" variant="secondary" disabled={saving} onClick={() => void save('print')}>
            <Printer size={16} />
            Save &amp; Print
          </Button>
          <Button type="button" variant="ghost" disabled={saving} onClick={() => void resetForm()}>
            <RotateCcw size={16} />
            Reset Form
          </Button>
          </div>
        </section>
      </form>
    </div>
  );
}
