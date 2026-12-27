'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Clock,
  Info,
  Minus,
  Plus,
  Printer,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  calculateResortPricing,
  formatGuestCount,
  formatPHP,
  formatTime12h,
  getTodayManilaISO,
} from '@/lib/pricing';
import { StatusBadge } from '@/components/StatusBadge';
import type {
  AdmissionRateRule,
  Cottage,
  CottageRateRule,
  GuestCategory,
  Profile,
  ResortSettings,
  SpecialDate,
  TimeSession,
  WalkinSubmission,
} from '@/types/resort';

interface WalkInFlowClientProps {
  settings: ResortSettings;
  categories: GuestCategory[];
  sessions: TimeSession[];
  specialDates: SpecialDate[];
  admissionRules: AdmissionRateRule[];
  cottages: Cottage[];
  cottageRules: CottageRateRule[];
  profile: Profile | null;
  initialDate?: string;
  initialSessionId?: number;
  initialCottageId?: number | null;
  initialCounts?: Record<string, number>;
}

const ARRIVAL_WINDOWS = [
  '07:00 AM – 09:00 AM',
  '09:00 AM – 11:00 AM',
  '11:00 AM – 01:00 PM',
  '01:00 PM – 03:00 PM',
  '03:00 PM – 05:00 PM',
  '05:00 PM – 07:00 PM',
];

export function WalkInFlowClient({
  settings,
  categories,
  sessions,
  specialDates,
  admissionRules,
  cottages,
  cottageRules,
  profile,
  initialDate,
  initialSessionId,
  initialCottageId = null,
  initialCounts,
}: WalkInFlowClientProps) {
  const [visitDate, setVisitDate] = useState(initialDate || getTodayManilaISO());
  const [arrivalWindow, setArrivalWindow] = useState(ARRIVAL_WINDOWS[0]);
  const [sessionId, setSessionId] = useState<number>(initialSessionId || sessions[0]?.id || 1);
  const [repName, setRepName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [email, setEmail] = useState(profile?.email ?? '');
  const [preferredCottageId, setPreferredCottageId] = useState<number | null>(initialCottageId);
  const [specialNotes, setSpecialNotes] = useState('');
  const [policyAgreed, setPolicyAgreed] = useState(false);

  const [counts, setCounts] = useState<Record<string, number>>(() => {
    const base: Record<string, number> = {};
    for (const c of categories) {
      base[c.code] = initialCounts?.[c.code] ?? (c.code === 'adult' ? 2 : 0);
    }
    if (Object.values(base).reduce((a, b) => a + b, 0) === 0 && categories[0]) {
      base[categories[0].code] = 2;
    }
    return base;
  });

  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `walkin-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<WalkinSubmission | null>(null);

  const pricing = useMemo(
    () =>
      calculateResortPricing({
        visitDate,
        sessionId,
        guestBreakdown: counts,
        cottageId: preferredCottageId,
        categories,
        sessions,
        specialDates,
        admissionRules,
        cottages,
        cottageRules,
      }),
    [
      visitDate,
      sessionId,
      counts,
      preferredCottageId,
      categories,
      sessions,
      specialDates,
      admissionRules,
      cottages,
      cottageRules,
    ]
  );

  function adjustCount(code: string, delta: number) {
    setCounts((prev) => {
      const next = Math.max(0, Math.min(40, (prev[code] ?? 0) + delta));
      const updated = { ...prev, [code]: next };
      if (Object.values(updated).reduce((a, b) => a + b, 0) === 0) return prev;
      return updated;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!policyAgreed) {
      setError('Please acknowledge the resort admission and safety policies.');
      return;
    }

    setSubmitting(true);
    setError(null);

    const supabase = createClient();
    const { data, error: rpcErr } = await supabase.rpc('submit_walkin_preregistration', {
      p_representative_name: repName.trim(),
      p_phone: phone.trim(),
      p_email: email.trim(),
      p_visit_date: visitDate,
      p_arrival_window: arrivalWindow,
      p_session_id: sessionId,
      p_guest_breakdown: counts,
      p_total_guests: pricing.totalGuests,
      p_preferred_cottage_id: preferredCottageId,
      p_special_notes: specialNotes.trim(),
      p_estimated_breakdown: {
        seasonType: pricing.seasonType,
        seasonLabel: pricing.seasonLabel,
        sessionName: pricing.session?.name,
        admissionLines: pricing.admissionLines,
        cottageLine: pricing.cottageLine,
      },
      p_estimated_total: pricing.totalAmount,
      p_idempotency_key: idempotencyKey,
    });

    setSubmitting(false);
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }

    setCreated(data as WalkinSubmission);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (created) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-stone-line bg-white p-8 sm:p-10 shadow-xs space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-line pb-5">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
              Walk-In Queue Reference Issued
            </p>
            <h2 className="mt-1 font-display text-[32px] font-semibold tracking-tight text-teal-deep">
              {created.reference_no}
            </h2>
            <p className="mt-1 font-display text-[20px] font-semibold text-sand">
              Daily Queue Number: #{created.queue_number}
            </p>
          </div>
          <StatusBadge status={created.status} />
        </div>

        {/* Mandatory Clear Notice */}
        <div className="flex items-start gap-3 rounded-xl border border-[#E7CFA1] bg-[#FBF3E4] p-4 text-[13.5px] text-[#7D5211]">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <strong>Subject to Reception Verification:</strong> This walk-in reference saves your
            details in the reception queue so staff can serve you faster. It is{' '}
            <strong>not</strong> an admission ticket, paid receipt, or guaranteed cottage assignment.
            Final fees and availability are confirmed at the counter. Reference valid for{' '}
            {settings.walkin_expiry_hours} hours.
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-12 items-center rounded-2xl border border-stone-line bg-canvas/50 p-6">
          <div className="sm:col-span-4 flex justify-center">
            <div className="rounded-xl border border-stone-line bg-white p-3">
              <QRCodeSVG value={`tampisaw:walkin:${created.qr_token}`} size={146} />
            </div>
          </div>
          <div className="sm:col-span-8 space-y-2 text-[14px]">
            <p>
              <strong>Representative:</strong> {created.representative_name} ({created.phone})
            </p>
            <p>
              <strong>Intended Visit:</strong> {created.visit_date} · {created.arrival_window}
            </p>
            <p>
              <strong>Selected Session:</strong> {pricing.session?.name}
            </p>
            <p>
              <strong>Declared Group Size:</strong> {formatGuestCount(created.total_guests)}
            </p>
            <p>
              <strong>Estimated Fee (Before Staff Check):</strong>{' '}
              <strong className="text-teal-deep">{formatPHP(Number(created.estimated_total))}</strong>
            </p>
            <p className="text-[12px] text-teal-deep/65 pt-1">
              Present a screenshot or printed copy of this reference or QR code upon reaching the
              Reception &amp; Cashier Desk.
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap gap-3">
          <button type="button" onClick={() => window.print()} className="btn-sand !py-2.5 !px-6 !text-[12.5px]">
            <Printer className="h-4 w-4" /> Print / Save Queue Pass
          </button>
          <Link href="/portal" className="btn-outline-sand !py-2.5 !px-6 !text-[12.5px]">
            View in Guest Portal
          </Link>
          <button
            type="button"
            onClick={() => setCreated(null)}
            className="text-[12.5px] uppercase tracking-[0.14em] text-teal-deep/70 hover:text-teal-deep px-3 cursor-pointer"
          >
            Submit Another Group
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-6">
        {/* Representative & Visit Timing */}
        <div className="rounded-2xl border border-stone-line bg-white p-7 shadow-xs space-y-5">
          <h2 className="font-display text-[22px] font-semibold text-teal-deep">
            1. Group Representative &amp; Arrival Window
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Visit Date *
              </label>
              <input
                type="date"
                required
                min={getTodayManilaISO()}
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="input-editorial"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Estimated Arrival Window *
              </label>
              <select
                value={arrivalWindow}
                onChange={(e) => setArrivalWindow(e.target.value)}
                className="input-editorial"
              >
                {ARRIVAL_WINDOWS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
              Intended Time Session *
            </label>
            <select
              value={sessionId}
              onChange={(e) => setSessionId(Number(e.target.value))}
              className="input-editorial"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({formatTime12h(s.start_time)} – {formatTime12h(s.end_time)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Main Guest / Rep Name *
              </label>
              <input
                required
                value={repName}
                onChange={(e) => setRepName(e.target.value)}
                className="input-editorial"
                placeholder="Full Name"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Mobile Number *
              </label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-editorial"
                placeholder="+63 9XX XXX XXXX"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Email (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-editorial"
                placeholder="you@example.com"
              />
            </div>
          </div>
        </div>

        {/* Guest Category Breakdown (Total strictly derived from counts per Sec. 5.2!) */}
        <div className="rounded-2xl border border-stone-line bg-white p-7 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[22px] font-semibold text-teal-deep">
              2. Guest Category Breakdown
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-deep px-3.5 py-1 text-[12px] font-semibold text-white">
              <Users className="h-3.5 w-3.5 text-emerald-300" />
              Total: {formatGuestCount(pricing.totalGuests)}
            </span>
          </div>
          <p className="text-[13px] text-teal-deep/70">
            Total headcount is computed automatically from your category counts. Senior Citizen &amp;
            PWD discounts require valid original ID verification at the reception counter.
          </p>

          <div className="divide-y divide-stone-line overflow-hidden rounded-xl border border-stone-line">
            {categories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between p-4">
                <div>
                  <p className="font-medium text-teal-deep">{cat.name}</p>
                  <p className="text-[12px] text-teal-deep/65">
                    {cat.age_rule}
                    {cat.requires_proof ? ' · Valid ID required at desk' : ''}
                    {!cat.counts_toward_capacity ? ' · Does not count toward capacity' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => adjustCount(cat.code, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-line hover:border-teal-booking hover:bg-cream cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center font-semibold">{counts[cat.code] ?? 0}</span>
                  <button
                    type="button"
                    onClick={() => adjustCount(cat.code, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-line hover:border-teal-booking hover:bg-cream cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Optional Cottage Preference & Notes */}
        <div className="rounded-2xl border border-stone-line bg-white p-7 shadow-xs space-y-4">
          <h2 className="font-display text-[22px] font-semibold text-teal-deep">
            3. Optional Cottage Preference &amp; Notes
          </h2>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
              Preferred Cottage (Subject to Availability on Arrival)
            </label>
            <select
              value={preferredCottageId ?? ''}
              onChange={(e) => setPreferredCottageId(e.target.value ? Number(e.target.value) : null)}
              className="input-editorial"
            >
              <option value="">No cottage needed / Decide at reception</option>
              {cottages
                .filter((c) => c.walkin_eligible && c.status === 'available')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code} · {c.category} · Max {c.max_capacity} guests)
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
              Special Notes or Accessibility Requests
            </label>
            <textarea
              rows={3}
              value={specialNotes}
              onChange={(e) => setSpecialNotes(e.target.value)}
              className="input-editorial"
              placeholder="Any mobility assistance, children's swim gear needed, or notes for reception..."
            />
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-stone-line bg-cream/70 p-4 text-[13.5px] cursor-pointer">
            <input
              type="checkbox"
              checked={policyAgreed}
              onChange={(e) => setPolicyAgreed(e.target.checked)}
              className="mt-1 accent-teal-booking h-4 w-4"
            />
            <span>
              I acknowledge the natural-water pool safety rules and understand that this walk-in
              pre-registration is <strong>not</strong> a confirmed reservation or paid ticket until
              verified by reception staff upon arrival.
            </span>
          </label>

          {error && (
            <div className="rounded-xl border border-[#E8BEBE] bg-[#FBEAEA] p-4 text-[13.5px] text-[#8B2C2C]">
              {error}
            </div>
          )}

          <button type="submit" disabled={submitting || !policyAgreed} className="btn-sand w-full !py-3.5">
            {submitting ? 'Generating Queue Reference...' : 'Submit Walk-In Pre-Registration'}
          </button>
        </div>
      </form>

      {/* Right Column: Live Estimated Fee Breakdown */}
      <aside className="lg:col-span-4 lg:sticky lg:top-[96px] space-y-5">
        <div className="overflow-hidden rounded-2xl border border-stone-line bg-white shadow-sm">
          <div className="bg-teal-deep px-6 py-5 text-white">
            <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
              Estimated Walk-In Quote
            </span>
            <p className="mt-1.5 font-display text-[30px] font-semibold leading-none">
              {formatPHP(pricing.totalAmount)}
            </p>
            <p className="mt-1.5 text-[12px] text-white/75">
              {pricing.seasonLabel} · Subject to Staff Verification
            </p>
          </div>

          <div className="p-6 space-y-4 text-[13.5px]">
            <div className="space-y-1.5">
              <span className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/60">
                Admission Estimate
              </span>
              {pricing.admissionLines.map((line) => (
                <div key={line.categoryId} className="flex justify-between">
                  <span>
                    {line.count} × {line.name}
                  </span>
                  <span>{formatPHP(line.subtotal)}</span>
                </div>
              ))}
            </div>

            {pricing.cottageLine && (
              <div className="border-t border-stone-line/70 pt-3 flex justify-between">
                <div>
                  <span className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/60">
                    Preferred Cottage (Not Held)
                  </span>
                  <span>{pricing.cottageLine.name}</span>
                </div>
                <strong>{formatPHP(pricing.cottageSubtotal)}</strong>
              </div>
            )}

            <div className="border-t border-stone-line pt-3 flex justify-between font-semibold text-[15px]">
              <span>Estimated Total</span>
              <span>{formatPHP(pricing.totalAmount)}</span>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-stone-line bg-canvas/60 p-3.5 text-[12.5px] text-teal-deep/75">
              <Info className="h-4 w-4 text-teal-booking shrink-0 mt-0.5" />
              <span>
                Want a <strong>guaranteed cottage</strong>? Use{' '}
                <Link href="/reserve" className="font-semibold text-teal-booking underline">
                  Advance Cottage Reservation
                </Link>{' '}
                instead to place an exclusive hold.
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs text-[13px] text-teal-deep/80 space-y-2">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-teal-deep">
            <Clock className="h-4 w-4 text-teal-booking" /> What Happens at Reception
          </div>
          <ol className="list-decimal pl-4 space-y-1">
            <li>Show your reference number or QR code at the desk.</li>
            <li>Staff verify headcount, IDs, and actual check-in session.</li>
            <li>Assign available cottage (if requested) and settle payment.</li>
            <li>Receive your payment acknowledgement &amp; enter the spring!</li>
          </ol>
        </div>
      </aside>
    </div>
  );
}
