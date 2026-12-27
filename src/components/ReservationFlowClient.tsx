'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  Hourglass,
  Minus,
  Plus,
  Printer,
  ShieldCheck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  calculateResortPricing,
  findApplicableCottageRate,
  formatGuestCount,
  formatPHP,
  formatTime12h,
  getTodayManilaISO,
  resolveSeasonForDate,
} from '@/lib/pricing';
import { StatusBadge } from '@/components/StatusBadge';
import type {
  AdmissionRateRule,
  Cottage,
  CottageAvailabilityRow,
  CottageRateRule,
  GuestCategory,
  Profile,
  Reservation,
  ResortSettings,
  SpecialDate,
  TimeSession,
} from '@/types/resort';

interface ReservationFlowClientProps {
  settings: ResortSettings;
  categories: GuestCategory[];
  sessions: TimeSession[];
  specialDates: SpecialDate[];
  admissionRules: AdmissionRateRule[];
  cottages: Cottage[];
  cottageRules: CottageRateRule[];
  profile: Profile | null;
  userId: string | null;
  initialDate?: string;
  initialSessionId?: number;
  initialCottageId?: number | null;
  initialCounts?: Record<string, number>;
  hasBottomNav?: boolean;
}

export function ReservationFlowClient({
  settings,
  categories,
  sessions,
  specialDates,
  admissionRules,
  cottages,
  cottageRules,
  profile,
  userId,
  initialDate,
  initialSessionId,
  initialCottageId = null,
  initialCounts,
  hasBottomNav = false,
}: ReservationFlowClientProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [visitDate, setVisitDate] = useState(initialDate || getTodayManilaISO());
  const [sessionId, setSessionId] = useState<number>(initialSessionId || sessions[0]?.id || 1);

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

  // Category filter pill state (clean individual selectable cards)
  const eligibleCottages = useMemo(
    () => cottages.filter((c) => c.reservation_eligible),
    [cottages]
  );
  const cottageCategories = useMemo(
    () => ['All', ...Array.from(new Set(eligibleCottages.map((c) => c.category)))],
    [eligibleCottages]
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedCottageId, setSelectedCottageId] = useState<number | null>(initialCottageId);
  const [expandedSessionsFor, setExpandedSessionsFor] = useState<Record<number, boolean>>({});

  // Multi-facet Filter Drawer
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'lowest' | 'highest' | 'capacity'>('lowest');
  const [filterZone, setFilterZone] = useState<string>('All');
  const [filterAmenities, setFilterAmenities] = useState<string[]>([]);
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Live availability from Postgres RPC
  const [availability, setAvailability] = useState<Record<number, CottageAvailabilityRow>>({});
  const [loadingAvail, setLoadingAvail] = useState(false);

  // Summary expandable disclosures
  const [showAdmissionDetails, setShowAdmissionDetails] = useState(true);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);

  // Step 2: Guest Details & Hold Submission
  const [guestName, setGuestName] = useState(profile?.full_name ?? '');
  const [guestEmail, setGuestEmail] = useState(profile?.email ?? '');
  const [guestPhone, setGuestPhone] = useState(profile?.phone ?? '');
  const [specialRequests, setSpecialRequests] = useState('');
  const [policyAgreed, setPolicyAgreed] = useState(false);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `res-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const [submittingHold, setSubmittingHold] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Step 3: Created Reservation + Hold Timer + Proof of Payment Upload
  const [createdRes, setCreatedRes] = useState<Reservation | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<'gcash' | 'bank_transfer'>('gcash');
  const [payRef, setPayRef] = useState('');
  const [payAmount, setPayAmount] = useState<string>('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofDone, setProofDone] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function fetchAvailability() {
      setLoadingAvail(true);
      const supabase = createClient();
      const { data } = await supabase.rpc('get_cottage_availability', {
        p_visit_date: visitDate,
        p_session_id: sessionId,
      });
      if (!mounted) return;
      const map: Record<number, CottageAvailabilityRow> = {};
      for (const row of (data ?? []) as CottageAvailabilityRow[]) {
        map[row.cottage_id] = row;
      }
      setAvailability(map);
      setLoadingAvail(false);
    }
    fetchAvailability();
    return () => {
      mounted = false;
    };
  }, [visitDate, sessionId]);

  // Countdown timer for temporary hold
  useEffect(() => {
    if (!createdRes?.hold_expires_at) return;
    const target = new Date(createdRes.hold_expires_at).getTime();
    const tick = () => {
      setSecondsLeft(Math.max(0, Math.floor((target - Date.now()) / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [createdRes?.hold_expires_at]);

  const pricing = useMemo(
    () =>
      calculateResortPricing({
        visitDate,
        sessionId,
        guestBreakdown: counts,
        cottageId: selectedCottageId,
        categories,
        sessions,
        specialDates,
        admissionRules,
        cottages,
        cottageRules,
        depositPercent: Number(settings.deposit_percent),
      }),
    [
      visitDate,
      sessionId,
      counts,
      selectedCottageId,
      categories,
      sessions,
      specialDates,
      admissionRules,
      cottages,
      cottageRules,
      settings.deposit_percent,
    ]
  );

  const { seasonType } = resolveSeasonForDate(visitDate, specialDates);
  const currentSession = sessions.find((s) => s.id === sessionId) ?? sessions[0];

  const allZones = useMemo(() => ['All', ...Array.from(new Set(cottages.map((c) => c.zone)))], [cottages]);
  const allAmenities = useMemo(
    () => Array.from(new Set(cottages.flatMap((c) => c.amenities))).sort(),
    [cottages]
  );

  function adjustCount(code: string, delta: number) {
    setCounts((prev) => {
      const next = Math.max(0, Math.min(30, (prev[code] ?? 0) + delta));
      const updated = { ...prev, [code]: next };
      if (Object.values(updated).reduce((a, b) => a + b, 0) === 0) return prev;
      return updated;
    });
  }

  function getCottagePrice(cottageId: number, sId: number = sessionId) {
    const rule = findApplicableCottageRate(cottageId, sId, visitDate, seasonType, cottageRules);
    return Number(rule?.amount ?? 0);
  }

  const filteredCottages = useMemo(() => {
    const activeSeason = resolveSeasonForDate(visitDate, specialDates).seasonType;
    const list = eligibleCottages.filter((c) => {
      if (selectedCategory !== 'All' && c.category !== selectedCategory) return false;
      if (filterZone !== 'All' && c.zone !== filterZone) return false;
      if (filterAmenities.length > 0 && !filterAmenities.every((a) => c.amenities.includes(a))) {
        return false;
      }
      if (onlyAvailable && availability[c.id] && !availability[c.id].is_available) return false;
      return true;
    });

    const getRate = (id: number) => {
      const rule = findApplicableCottageRate(id, sessionId, visitDate, activeSeason, cottageRules);
      return Number(rule?.amount ?? 0);
    };

    list.sort((a, b) => {
      if (sortBy === 'capacity') return b.max_capacity - a.max_capacity;
      const pA = getRate(a.id);
      const pB = getRate(b.id);
      return sortBy === 'lowest' ? pA - pB : pB - pA;
    });

    return list;
  }, [
    eligibleCottages,
    selectedCategory,
    filterZone,
    filterAmenities,
    onlyAvailable,
    availability,
    sortBy,
    sessionId,
    visitDate,
    specialDates,
    cottageRules,
  ]);

  async function handleCreateHold(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCottageId) {
      setSubmitError('Please select a cottage before submitting.');
      return;
    }
    if (!policyAgreed) {
      setSubmitError('Please acknowledge the resort reservation and safety policies.');
      return;
    }

    setSubmittingHold(true);
    setSubmitError(null);

    const supabase = createClient();
    const { data, error } = await supabase.rpc('create_advance_reservation', {
      p_cottage_id: selectedCottageId,
      p_session_id: sessionId,
      p_visit_date: visitDate,
      p_guest_name: guestName.trim(),
      p_guest_phone: guestPhone.trim(),
      p_guest_email: guestEmail.trim(),
      p_guest_breakdown: counts,
      p_total_guests: pricing.totalGuests,
      p_selected_addons: [],
      p_rate_snapshot: {
        seasonType: pricing.seasonType,
        seasonLabel: pricing.seasonLabel,
        sessionName: pricing.session?.name,
        admissionLines: pricing.admissionLines,
        cottageLine: pricing.cottageLine,
      },
      p_admission_subtotal: pricing.admissionSubtotal,
      p_cottage_subtotal: pricing.cottageSubtotal,
      p_addons_subtotal: 0,
      p_discount_amount: pricing.discountAmount,
      p_total_amount: pricing.totalAmount,
      p_deposit_required: pricing.depositRequired,
      p_special_requests: specialRequests.trim(),
      p_idempotency_key: idempotencyKey,
    });

    setSubmittingHold(false);
    if (error) {
      setSubmitError(error.message);
      return;
    }

    const resRecord = data as Reservation;
    setCreatedRes(resRecord);
    setPayAmount(String(resRecord.deposit_required));
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleUploadProof(e: React.FormEvent) {
    e.preventDefault();
    if (!createdRes || !userId) return;
    setUploadingProof(true);
    setProofError(null);

    const supabase = createClient();
    let proofPath = '';

    if (proofFile) {
      const ext = proofFile.name.split('.').pop() || 'png';
      const storagePath = `${userId}/${createdRes.booking_ref}-${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('payment-proofs')
        .upload(storagePath, proofFile, { upsert: true });
      if (uploadErr) {
        setUploadingProof(false);
        setProofError(`File upload failed: ${uploadErr.message}`);
        return;
      }
      proofPath = storagePath;
    }

    const txNo = `PAY-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
    const amountNum = Number(payAmount) || createdRes.deposit_required;

    const { error: payErr } = await supabase.from('payments').insert({
      transaction_no: txNo,
      reservation_id: createdRes.id,
      user_id: userId,
      amount: amountNum,
      method: payMethod,
      provider_reference: payRef.trim(),
      proof_url: proofPath,
      status: 'for_verification',
      notes: 'Guest uploaded payment proof for manual staff verification.',
    });

    if (payErr) {
      setUploadingProof(false);
      setProofError(payErr.message);
      return;
    }

    await supabase
      .from('reservations')
      .update({ status: 'payment_verification', payment_status: 'for_verification' })
      .eq('id', createdRes.id);

    setCreatedRes((prev) =>
      prev ? { ...prev, status: 'payment_verification', payment_status: 'for_verification' } : prev
    );
    setUploadingProof(false);
    setProofDone(true);
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className={`space-y-7 ${step < 3 ? 'pb-24 lg:pb-0' : ''}`}>
      {/* Editable Top Search Card */}
      {step < 3 && (
        <div className="rounded-2xl border border-stone-line bg-white p-5 sm:p-6 shadow-xs">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end">
            <div className="md:col-span-3">
              <label className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1.5">
                <Calendar className="h-3.5 w-3.5 text-teal-booking" /> Visit Date
              </label>
              <input
                type="date"
                min={getTodayManilaISO()}
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="input-editorial"
              />
            </div>

            <div className="md:col-span-4">
              <label className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1.5">
                <Clock className="h-3.5 w-3.5 text-teal-booking" /> Time Session
              </label>
              <select
                value={sessionId}
                onChange={(e) => setSessionId(Number(e.target.value))}
                className="input-editorial"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatTime12h(s.start_time)}–{formatTime12h(s.end_time)})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-5">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1.5">
                <Users className="h-3.5 w-3.5 text-teal-booking" /> Guests ({pricing.totalGuests} total · {pricing.capacityHeadcount} capacity)
              </span>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-line bg-canvas/60 px-2.5 py-1.5 text-[12.5px]"
                  >
                    <span className="font-medium text-teal-deep">{cat.name.split(' ')[0]}</span>
                    <button
                      type="button"
                      onClick={() => adjustCount(cat.code, -1)}
                      className="flex h-6 w-6 items-center justify-center rounded-lg border border-stone-line bg-white hover:border-teal-booking cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-4 text-center font-semibold">{counts[cat.code] ?? 0}</span>
                    <button
                      type="button"
                      onClick={() => adjustCount(cat.code, 1)}
                      className="flex h-6 w-6 items-center justify-center rounded-lg border border-stone-line bg-white hover:border-teal-booking cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-line/60 pt-3 text-[12.5px]">
            <span className="text-teal-deep/75">
              Active Pricing Rule: <strong className="text-teal-booking">{pricing.seasonLabel}</strong>
            </span>
            {pricing.isClosedDate && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#8B2C2C]">
                <AlertTriangle className="h-4 w-4" /> Resort is closed on this date. Please pick another date.
              </span>
            )}
          </div>
        </div>
      )}

      {/* Visual 3-Step Numbered Pill Stepper */}
      <div className="flex flex-wrap items-center gap-2.5">
        {(
          [
            { n: 1, label: 'Select Cottage' },
            { n: 2, label: 'Review & Hold' },
            { n: 3, label: 'Deposit & Pass' },
          ] as const
        ).map((item, idx) => {
          const isCurrent = step === item.n;
          const isCompleted = step > item.n;
          return (
            <div key={item.n} className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={item.n === 3 || (item.n > 1 && !selectedCottageId) || step === 3}
                onClick={() => setStep(item.n)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-semibold transition cursor-pointer disabled:cursor-default ${
                  isCurrent
                    ? 'border-teal-deep bg-teal-deep text-white shadow-xs'
                    : isCompleted
                      ? 'border-teal-booking/40 bg-cream text-teal-booking'
                      : 'border-stone-line bg-white text-teal-deep/45'
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                    isCurrent
                      ? 'bg-sand text-white'
                      : isCompleted
                        ? 'bg-teal-booking text-white'
                        : 'bg-canvas text-teal-deep/50'
                  }`}
                >
                  {isCompleted ? <Check className="h-3 w-3" /> : item.n}
                </span>
                <span>{item.label}</span>
              </button>
              {idx < 2 && <span className="hidden sm:block h-px w-6 bg-stone-line" />}
            </div>
          );
        })}
      </div>

      {/* Main Split: Left 8 cols (Flow) + Right 4 cols (Persistent Booking Summary) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        <div className={step === 3 ? 'lg:col-span-12' : 'lg:col-span-8 space-y-6'}>
          {/* ============================================================== */}
          {/* STEP 1: SELECT A COTTAGE (Clean Category Pills + Cottage Cards)*/}
          {/* ============================================================== */}
          {step === 1 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-[28px] font-semibold text-teal-deep">
                    Select a Cottage
                  </h2>
                  <p className="text-[13.5px] text-teal-deep/70">
                    {loadingAvail
                      ? 'Verifying live cottage availability...'
                      : `Showing ${filteredCottages.length} cottage(s) eligible for advance booking.`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'lowest' | 'highest' | 'capacity')}
                    className="input-editorial !w-auto !py-2 !text-[13px]"
                  >
                    <option value="lowest">Sort: Lowest Rate</option>
                    <option value="highest">Sort: Highest Rate</option>
                    <option value="capacity">Sort: Largest Capacity</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setFiltersOpen((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-full border border-stone-line bg-white px-4 py-2 text-[13px] font-semibold text-teal-deep hover:border-teal-booking cursor-pointer"
                  >
                    <Filter className="h-3.5 w-3.5 text-teal-booking" />
                    Filters {filterAmenities.length > 0 || filterZone !== 'All' || onlyAvailable ? '•' : ''}
                  </button>
                </div>
              </div>

              {/* Horizontal Rounded Category Filter Pills */}
              <div className="flex flex-wrap gap-2">
                {cottageCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-full border px-4 py-1.5 text-[12.5px] font-semibold transition cursor-pointer ${
                      selectedCategory === cat
                        ? 'border-sand bg-sand text-white shadow-xs'
                        : 'border-stone-line bg-white text-teal-deep hover:border-teal-booking'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Multi-Facet Filter Drawer */}
              {filtersOpen && (
                <div className="rounded-2xl border border-stone-line bg-white p-6 shadow-xs space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1.5">
                        Resort Zone
                      </label>
                      <select
                        value={filterZone}
                        onChange={(e) => setFilterZone(e.target.value)}
                        className="input-editorial"
                      >
                        {allZones.map((z) => (
                          <option key={z} value={z}>
                            {z}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-end">
                      <label className="flex items-center gap-2.5 rounded-xl border border-stone-line px-4 py-2.5 text-[13.5px] w-full cursor-pointer hover:border-teal-booking">
                        <input
                          type="checkbox"
                          checked={onlyAvailable}
                          onChange={(e) => setOnlyAvailable(e.target.checked)}
                          className="accent-teal-booking h-4 w-4"
                        />
                        <span>Available cottages only</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <span className="block text-[12px] font-semibold text-teal-deep/75 mb-2">
                      Features &amp; Amenities
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {allAmenities.map((am) => {
                        const active = filterAmenities.includes(am);
                        return (
                          <button
                            key={am}
                            type="button"
                            onClick={() =>
                              setFilterAmenities((prev) =>
                                prev.includes(am) ? prev.filter((x) => x !== am) : [...prev, am]
                              )
                            }
                            className={`rounded-full border px-3 py-1 text-[12px] font-medium cursor-pointer ${
                              active
                                ? 'border-teal-deep bg-teal-deep text-white'
                                : 'border-stone-line bg-canvas/50 text-teal-deep hover:border-teal-booking'
                            }`}
                          >
                            {am}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Clean Individual Selectable Cottage Cards */}
              {filteredCottages.length === 0 ? (
                <div className="rounded-2xl border border-stone-line bg-white p-10 text-center">
                  <p className="font-display text-xl font-semibold text-teal-deep">
                    No cottages match these filters.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setFilterZone('All');
                      setFilterAmenities([]);
                      setOnlyAvailable(false);
                    }}
                    className="btn-outline-sand mt-4"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {filteredCottages.map((cottage) => {
                    const av = availability[cottage.id];
                    const isAvailable = av ? av.is_available : cottage.status === 'available';
                    const exceedsCapacity =
                      cottage.strict_capacity &&
                      pricing.capacityHeadcount > cottage.max_capacity;
                    const unitRate = getCottagePrice(cottage.id);
                    const isSelected = selectedCottageId === cottage.id;
                    const expanded = !!expandedSessionsFor[cottage.id];

                    return (
                      <div
                        key={cottage.id}
                        className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition ${
                          isSelected
                            ? 'border-teal-booking ring-2 ring-teal-booking/20'
                            : 'border-stone-line hover:shadow-md'
                        }`}
                      >
                        <div className="grid grid-cols-1 gap-5 p-5 sm:p-6 md:grid-cols-12">
                          <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-teal-deep md:col-span-5">
                            <Image
                              src={cottage.images[0] || '/images/springfront-pavilion.jpg'}
                              alt={cottage.name}
                              fill
                              sizes="(max-width: 768px) 100vw, 35vw"
                              className="object-cover"
                            />
                            <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                              <span className="rounded-full bg-teal-deep/85 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
                                {cottage.code}
                              </span>
                              <StatusBadge status={isAvailable ? 'available' : 'reserved'} className="!py-0.5" />
                            </div>
                          </div>

                          <div className="md:col-span-7 flex flex-col justify-between">
                            <div>
                              <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-teal-booking">
                                {cottage.category}
                              </span>
                              <h3 className="mt-0.5 font-display text-[24px] font-semibold text-teal-deep">
                                {cottage.name}
                              </h3>
                              <p className="mt-1 text-[13px] font-medium text-teal-deep/65">
                                Max {cottage.max_capacity} guests · {cottage.size_sqm} sqm ·{' '}
                                {cottage.view_label} · {cottage.zone}
                              </p>
                              <p className="mt-2.5 text-[13.5px] leading-relaxed text-teal-deep/75">
                                {cottage.description}
                              </p>
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {cottage.amenities.map((am) => (
                                  <span
                                    key={am}
                                    className="rounded-full border border-stone-line bg-canvas/60 px-2.5 py-0.5 text-[11px] font-medium text-teal-deep/80"
                                  >
                                    {am}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {exceedsCapacity && (
                              <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#E8BEBE] bg-[#FBEAEA] px-3.5 py-2.5 text-[12.5px] text-[#8B2C2C]">
                                <AlertTriangle className="h-4 w-4 shrink-0" />
                                <span>
                                  Your group ({pricing.capacityHeadcount} capacity-counted guests)
                                  exceeds this cottage&apos;s strict maximum of {cottage.max_capacity}.
                                </span>
                              </div>
                            )}

                            {!isAvailable && av && (
                              <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#E7CFA1] bg-[#FBF3E4] px-3.5 py-2.5 text-[12.5px] text-[#7D5211]">
                                <Hourglass className="h-4 w-4 shrink-0" />
                                <span>Unavailable for this session: {av.unavailable_reason}.</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Rate Row + Expandable Session Comparison */}
                        <div className="border-t border-stone-line bg-canvas/40 px-5 sm:px-6 py-4">
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <p className="font-semibold text-teal-deep">
                                {currentSession?.name} ({formatTime12h(currentSession?.start_time ?? '')}–
                                {formatTime12h(currentSession?.end_time ?? '')})
                              </p>
                              <p className="mt-0.5 flex flex-wrap items-center gap-3 text-[12.5px] text-teal-deep/70">
                                <span className="inline-flex items-center gap-1 text-[#14594C] font-medium">
                                  <Check className="h-3.5 w-3.5" /> Free cancel ≥ 48h prior
                                </span>
                                <span>· {settings.deposit_percent}% deposit</span>
                                <span>· {pricing.seasonLabel}</span>
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-4 sm:justify-end">
                              <div className="text-right">
                                <span className="block font-display text-[23px] font-semibold text-teal-booking">
                                  {formatPHP(unitRate)}
                                </span>
                                <span className="block text-[11px] font-medium text-teal-deep/60">
                                  Cottage · {cottage.pricing_basis.replace('_', ' ')}
                                </span>
                              </div>

                              <button
                                type="button"
                                disabled={!isAvailable || exceedsCapacity || pricing.isClosedDate}
                                onClick={() => {
                                  setSelectedCottageId(cottage.id);
                                  setStep(2);
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="btn-sand !px-6 !py-2.5 !text-[13px]"
                              >
                                {isSelected ? 'Selected · Next' : 'Select Cottage'}
                              </button>
                            </div>
                          </div>

                          <div className="mt-3 border-t border-stone-line/60 pt-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSessionsFor((prev) => ({
                                  ...prev,
                                  [cottage.id]: !prev[cottage.id],
                                }))
                              }
                              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-teal-booking hover:text-sand cursor-pointer"
                            >
                              {expanded ? (
                                <>
                                  Hide Other Sessions <ChevronUp className="h-3.5 w-3.5" />
                                </>
                              ) : (
                                <>
                                  Compare Other Session Rates <ChevronDown className="h-3.5 w-3.5" />
                                </>
                              )}
                            </button>

                            {expanded && (
                              <div className="mt-3 divide-y divide-stone-line/60 overflow-hidden rounded-xl border border-stone-line bg-white">
                                {sessions
                                  .filter((s) => s.id !== sessionId)
                                  .map((other) => {
                                    const rate = getCottagePrice(cottage.id, other.id);
                                    return (
                                      <div
                                        key={other.id}
                                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[13px]"
                                      >
                                        <div>
                                          <span className="font-semibold text-teal-deep">{other.name}</span>{' '}
                                          <span className="text-teal-deep/65">
                                            ({formatTime12h(other.start_time)}–{formatTime12h(other.end_time)})
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-4">
                                          <strong>{formatPHP(rate)}</strong>
                                          <button
                                            type="button"
                                            onClick={() => setSessionId(other.id)}
                                            className="rounded-full bg-cream px-3 py-1 text-[11.5px] font-semibold text-teal-booking hover:bg-teal-deep hover:text-white transition cursor-pointer"
                                          >
                                            Switch
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ============================================================== */}
          {/* STEP 2: GUEST DETAILS, POLICIES & PLACE TEMPORARY HOLD         */}
          {/* ============================================================== */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="mb-1.5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-teal-deep/70 hover:text-teal-deep cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Cottages
                </button>
                <h2 className="font-display text-[30px] font-semibold text-teal-deep">
                  Review &amp; Place Hold
                </h2>
              </div>

              {!userId ? (
                <div className="rounded-2xl border border-stone-line bg-white p-8 shadow-xs">
                  <h3 className="font-display text-[22px] font-semibold text-teal-deep">
                    Sign In Required for Advance Reservations
                  </h3>
                  <p className="mt-2 text-[14.5px] text-teal-deep/75">
                    Per resort reservation policy, advance cottage bookings require a guest account so
                    you can upload deposit proofs, view confirmation status, and request reschedules.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      href={`/login?next=${encodeURIComponent(
                        `/reserve?date=${visitDate}&session=${sessionId}&cottage=${selectedCottageId ?? ''}`
                      )}`}
                      className="btn-sand"
                    >
                      Sign In or Create Account
                    </Link>
                    <Link href="/walk-in" className="btn-outline-sand">
                      Or Pre-Register as Walk-In Without Account
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCreateHold} className="space-y-6">
                  <div className="rounded-2xl border border-stone-line bg-white p-7 shadow-xs space-y-4">
                    <h3 className="font-display text-[20px] font-semibold text-teal-deep">
                      Main Guest / Representative Details
                    </h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                          Full Name *
                        </label>
                        <input
                          required
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          className="input-editorial"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                          Mobile Number *
                        </label>
                        <input
                          required
                          value={guestPhone}
                          onChange={(e) => setGuestPhone(e.target.value)}
                          className="input-editorial"
                          placeholder="+63 9XX XXX XXXX"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        className="input-editorial"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                        Special Requests / Accessibility / Celebration Notes (Optional)
                      </label>
                      <textarea
                        rows={3}
                        value={specialRequests}
                        onChange={(e) => setSpecialRequests(e.target.value)}
                        className="input-editorial"
                        placeholder="Wheelchair access near steps, senior ID notes, birthday setup..."
                      />
                    </div>
                  </div>

                  {/* Policy & Hold Disclosure */}
                  <div className="rounded-2xl border border-stone-line bg-white p-7 shadow-xs space-y-4">
                    <h3 className="font-display text-[20px] font-semibold text-teal-deep">
                      Reservation Hold &amp; Policy Acknowledgement
                    </h3>
                    <div className="space-y-2.5 text-[13.5px] text-teal-deep/80">
                      <p>
                        <strong>Temporary Hold ({settings.hold_expiry_minutes} minutes):</strong>{' '}
                        Submitting places an exclusive temporary hold on your cottage while you send
                        your {settings.deposit_percent}% deposit ({formatPHP(pricing.depositRequired)})
                        and upload proof of payment. Unpaid holds expire automatically.
                      </p>
                      <p>
                        <strong>Confirmation Rule:</strong> Your reservation becomes{' '}
                        <em>Confirmed</em> only after reception staff verify your payment proof.
                      </p>
                      <p>
                        <strong>Cancellation:</strong> {settings.policy_cancellation}
                      </p>
                      <p>
                        <strong>No-Show:</strong> {settings.policy_noshow}
                      </p>
                    </div>

                    <label className="flex items-start gap-3 rounded-xl border border-stone-line bg-cream/70 p-4 text-[13.5px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={policyAgreed}
                        onChange={(e) => setPolicyAgreed(e.target.checked)}
                        className="mt-1 accent-teal-booking h-4 w-4"
                      />
                      <span>
                        I have reviewed the natural-water pool safety rules, cancellation policy, and
                        understand that my reservation is subject to deposit verification by resort
                        staff.
                      </span>
                    </label>

                    {submitError && (
                      <div className="rounded-xl border border-[#E8BEBE] bg-[#FBEAEA] p-4 text-[13.5px] text-[#8B2C2C]">
                        {submitError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submittingHold || !policyAgreed || pricing.isClosedDate}
                      className="btn-sand w-full !py-3.5"
                    >
                      {submittingHold
                        ? 'Locking Cottage & Creating Hold...'
                        : `Place ${settings.hold_expiry_minutes}-Minute Hold & Proceed to Deposit`}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 3: HOLD CONFIRMED + QR PASS + UPLOAD PROOF OF PAYMENT     */}
          {/* ============================================================== */}
          {step === 3 && createdRes && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Left: Booking Pass + QR + Hold Timer */}
              <div className="lg:col-span-6 rounded-2xl border border-stone-line bg-white p-8 shadow-xs space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-line pb-4">
                  <div>
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-teal-booking">
                      Advance Cottage Reservation
                    </p>
                    <h2 className="font-display text-[30px] font-semibold tracking-tight text-teal-deep">
                      {createdRes.booking_ref}
                    </h2>
                  </div>
                  <StatusBadge status={createdRes.status} />
                </div>

                {createdRes.status === 'pending_payment' && (
                  <div className="flex items-center justify-between rounded-xl border border-[#E7CFA1] bg-[#FBF3E4] p-4 text-[#7D5211]">
                    <div className="flex items-center gap-2.5 text-[13.5px]">
                      <Hourglass className="h-5 w-5 shrink-0" />
                      <div>
                        <strong>Temporary Cottage Hold Active</strong>
                        <p className="text-[12.5px]">
                          Upload your deposit proof before timer expires to prevent auto-release.
                        </p>
                      </div>
                    </div>
                    <span className="font-display text-[26px] font-semibold tabular-nums">
                      {mm}:{ss}
                    </span>
                  </div>
                )}

                <div className="flex flex-col items-center gap-4 rounded-2xl border border-stone-line bg-canvas/50 p-6 sm:flex-row">
                  <div className="rounded-xl bg-white p-3 border border-stone-line">
                    <QRCodeSVG value={`tampisaw:reservation:${createdRes.qr_token}`} size={130} />
                  </div>
                  <div className="space-y-1.5 text-[13.5px]">
                    <p>
                      <strong>Guest:</strong> {createdRes.guest_name} ({createdRes.guest_phone})
                    </p>
                    <p>
                      <strong>Date &amp; Session:</strong> {createdRes.visit_date} ·{' '}
                      {pricing.session?.name}
                    </p>
                    <p>
                      <strong>Cottage:</strong> {pricing.cottageLine?.name} ({pricing.cottageLine?.code})
                    </p>
                    <p>
                      <strong>Group Size:</strong> {formatGuestCount(createdRes.total_guests)}
                    </p>
                    <p className="text-[12px] text-teal-deep/65 pt-1">
                      QR encodes an opaque reference token only (zero personal details stored in QR).
                    </p>
                  </div>
                </div>

                <div className="space-y-2 border-t border-stone-line pt-4 text-[14px]">
                  <div className="flex justify-between">
                    <span>Admission Subtotal</span>
                    <span>{formatPHP(Number(createdRes.admission_subtotal))}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cottage Rental</span>
                    <span>{formatPHP(Number(createdRes.cottage_subtotal))}</span>
                  </div>
                  <div className="flex justify-between border-t border-stone-line pt-2 font-semibold text-[16px]">
                    <span>Total Reservation Amount</span>
                    <span>{formatPHP(Number(createdRes.total_amount))}</span>
                  </div>
                  <div className="flex justify-between text-teal-booking font-semibold">
                    <span>Required Deposit ({settings.deposit_percent}%)</span>
                    <span>{formatPHP(Number(createdRes.deposit_required))}</span>
                  </div>
                </div>

                <div className="no-print flex flex-wrap gap-3 pt-2">
                  <button type="button" onClick={() => window.print()} className="btn-outline-sand !py-2.5 !px-5 !text-[13px]">
                    <Printer className="h-4 w-4" /> Print Pass
                  </button>
                  <Link href="/portal" className="btn-teal !py-2.5 !px-5 !text-[13px]">
                    Go to My Guest Portal
                  </Link>
                </div>
              </div>

              {/* Right: Payment Instructions & Manual Proof Upload */}
              <div className="lg:col-span-6 rounded-2xl border border-stone-line bg-white p-8 shadow-xs space-y-6">
                <h3 className="font-display text-[24px] font-semibold text-teal-deep">
                  Submit Deposit Proof for Verification
                </h3>

                {proofDone ? (
                  <div className="rounded-xl border border-[#B8DDD5] bg-[#E6F3F0] p-6 text-[#14594C] space-y-3">
                    <div className="flex items-center gap-2 font-display text-[20px] font-semibold">
                      <ShieldCheck className="h-5 w-5" />
                      Payment Proof Submitted
                    </div>
                    <p className="text-[14px]">
                      Your payment record is now marked <strong>For Verification</strong>. Our
                      reception &amp; cashier staff will verify settlement and update your
                      reservation status to <strong>Confirmed</strong>. Track live updates anytime in
                      your Guest Portal.
                    </p>
                    <Link href="/portal" className="btn-sand mt-2 !py-2.5 !px-6 !text-[13px]">
                      View Status in My Portal
                    </Link>
                  </div>
                ) : (
                  <form onSubmit={handleUploadProof} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPayMethod('gcash')}
                        className={`rounded-xl border p-3.5 text-left text-[13px] transition cursor-pointer ${
                          payMethod === 'gcash'
                            ? 'border-sand bg-cream font-semibold'
                            : 'border-stone-line hover:border-teal-booking'
                        }`}
                      >
                        <span className="block font-semibold text-teal-deep">
                          GCash E-Wallet
                        </span>
                        <span className="text-[12px] text-teal-deep/70">
                          {settings.payment_instructions?.gcash?.account_number}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayMethod('bank_transfer')}
                        className={`rounded-xl border p-3.5 text-left text-[13px] transition cursor-pointer ${
                          payMethod === 'bank_transfer'
                            ? 'border-sand bg-cream font-semibold'
                            : 'border-stone-line hover:border-teal-booking'
                        }`}
                      >
                        <span className="block font-semibold text-teal-deep">
                          Bank Transfer
                        </span>
                        <span className="text-[12px] text-teal-deep/70">
                          {settings.payment_instructions?.bank_transfer?.bank_name}
                        </span>
                      </button>
                    </div>

                    <div className="rounded-xl border border-stone-line bg-canvas/60 p-4 text-[13px] space-y-1">
                      <p>
                        <strong>Account Name:</strong>{' '}
                        {settings.payment_instructions?.[payMethod]?.account_name}
                      </p>
                      <p>
                        <strong>Account / Mobile No.:</strong>{' '}
                        {settings.payment_instructions?.[payMethod]?.account_number}
                      </p>
                      <p className="text-teal-deep/70">
                        {settings.payment_instructions?.[payMethod]?.note}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                          Amount Sent (PHP) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          required
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="input-editorial"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                          Reference / Transaction No. *
                        </label>
                        <input
                          required
                          value={payRef}
                          onChange={(e) => setPayRef(e.target.value)}
                          className="input-editorial"
                          placeholder="e.g. GCash Ref # 801234567"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                        Upload Receipt / Screenshot (JPG, PNG, WEBP, PDF — max 5MB) *
                      </label>
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-teal-booking/50 bg-cream/50 p-5 text-[13.5px] text-teal-deep hover:bg-cream">
                        <Upload className="h-4 w-4 text-teal-booking" />
                        <span>{proofFile ? proofFile.name : 'Choose payment screenshot file...'}</span>
                        <input
                          type="file"
                          required
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {proofError && (
                      <div className="rounded-xl border border-[#E8BEBE] bg-[#FBEAEA] p-3 text-[13px] text-[#8B2C2C]">
                        {proofError}
                      </div>
                    )}

                    <button type="submit" disabled={uploadingProof} className="btn-sand w-full">
                      {uploadingProof ? 'Uploading Proof...' : 'Submit Proof for Staff Verification'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ============================================================== */}
        {/* PERSISTENT RIGHT-HAND BOOKING SUMMARY SIDEBAR (DESKTOP)        */}
        {/* ============================================================== */}
        {step < 3 && (
          <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-[96px] space-y-5">
            <div className="overflow-hidden rounded-2xl border border-stone-line bg-white shadow-sm">
              <div className="bg-teal-deep px-6 py-5 text-white">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                    Booking Summary
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11.5px] text-white/85">
                    {pricing.cottageLine ? '1 cottage' : '0 items'}
                  </span>
                </div>
                <p className="mt-2 font-display text-[30px] font-semibold leading-none">
                  {formatPHP(pricing.totalAmount)}
                </p>
                <p className="mt-1.5 text-[12px] text-white/75">
                  {visitDate} · {pricing.session?.name} · {pricing.seasonLabel}
                </p>
              </div>

              <div className="p-6 space-y-5 text-[13.5px]">
                {/* Admission Breakdown */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAdmissionDetails((v) => !v)}
                    className="flex w-full items-center justify-between font-semibold text-teal-deep cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      Admission ({pricing.totalGuests} guests)
                      {showAdmissionDetails ? (
                        <ChevronUp className="h-3.5 w-3.5 text-teal-booking" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-teal-booking" />
                      )}
                    </span>
                    <strong>{formatPHP(pricing.admissionSubtotal)}</strong>
                  </button>

                  {showAdmissionDetails && (
                    <div className="mt-2.5 space-y-1.5 rounded-xl bg-canvas/70 p-3 text-[12.5px] text-teal-deep/80">
                      {pricing.admissionLines.map((line) => (
                        <div key={line.categoryId} className="flex justify-between gap-2">
                          <span>
                            {line.count} × {line.name} ({formatPHP(line.unitPrice)})
                            {line.requiresProof ? ' *ID' : ''}
                          </span>
                          <span className="font-medium">{formatPHP(line.subtotal)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Selected Cottage */}
                <div className="border-t border-stone-line/70 pt-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/55">
                        Selected Cottage
                      </span>
                      {pricing.cottageLine ? (
                        <>
                          <p className="font-semibold text-teal-deep">
                            {pricing.cottageLine.name} ({pricing.cottageLine.code})
                          </p>
                          <button
                            type="button"
                            onClick={() => setStep(1)}
                            className="text-[12px] font-semibold text-sand hover:underline cursor-pointer"
                          >
                            Change cottage
                          </button>
                        </>
                      ) : (
                        <p className="text-teal-deep/55 italic">No cottage selected yet</p>
                      )}
                    </div>
                    <strong>{formatPHP(pricing.cottageSubtotal)}</strong>
                  </div>
                </div>

                {/* Deposit & Balance Summary */}
                <div className="border-t border-stone-line pt-4 space-y-1.5">
                  <div className="flex justify-between font-semibold text-[15px] text-teal-deep">
                    <span>Estimated Total</span>
                    <span>{formatPHP(pricing.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-[13px] text-teal-booking font-semibold">
                    <span>Deposit Due ({settings.deposit_percent}%)</span>
                    <span>{formatPHP(pricing.depositRequired)}</span>
                  </div>
                  <div className="flex justify-between text-[12.5px] text-teal-deep/65">
                    <span>Balance at Reception</span>
                    <span>{formatPHP(pricing.balanceOnArrival)}</span>
                  </div>
                </div>

                {step === 1 && selectedCottageId && (
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="btn-sand w-full !py-3 !text-[13px]"
                  >
                    Continue to Checkout →
                  </button>
                )}
              </div>
            </div>

            {/* Direct Booking Guarantee Card */}
            <div className="rounded-2xl border border-stone-line bg-cream p-5 text-[13px] text-teal-deep">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-teal-booking">
                Direct Resort Guarantee
              </p>
              <p className="mt-1.5 text-teal-deep/80 leading-relaxed">
                Zero third-party booking commissions. Your cottage slot is protected at the database
                level against double-booking for {settings.hold_expiry_minutes} minutes once placed on
                hold.
              </p>
            </div>
          </aside>
        )}
      </div>

      {/* MOBILE STICKY BOTTOM SUMMARY BAR */}
      {step < 3 && (
        <div
          className={`lg:hidden no-print fixed inset-x-0 z-30 border-t border-stone-line bg-white/95 px-4 py-3 backdrop-blur-md shadow-[0_-6px_20px_rgba(22,48,43,0.08)] ${
            hasBottomNav ? 'bottom-16' : 'bottom-0'
          }`}
        >
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMobileSummaryOpen(true)}
              className="text-left min-w-0 cursor-pointer"
            >
              <p className="font-display text-[20px] font-semibold leading-none text-teal-deep">
                {formatPHP(pricing.totalAmount)}
              </p>
              <p className="mt-0.5 truncate text-[11.5px] font-medium text-teal-booking">
                {pricing.cottageLine ? pricing.cottageLine.name : 'Pick a cottage'} · View breakdown
              </p>
            </button>

            {step === 1 && selectedCottageId ? (
              <button
                type="button"
                onClick={() => {
                  setStep(2);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="btn-sand shrink-0 !py-2.5 !px-5 !text-[12.5px]"
              >
                Continue →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMobileSummaryOpen(true)}
                className="btn-outline-sand shrink-0 !py-2 !px-4 !text-[12.5px]"
              >
                Summary
              </button>
            )}
          </div>
        </div>
      )}

      {/* MOBILE SLIDE-UP BOOKING SUMMARY SHEET */}
      {mobileSummaryOpen && step < 3 && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-xs">
          <div className="w-full max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-line pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-booking">
                  Booking Summary
                </p>
                <p className="font-display text-[24px] font-semibold text-teal-deep">
                  {formatPHP(pricing.totalAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileSummaryOpen(false)}
                aria-label="Close summary"
                className="rounded-full p-2 text-teal-deep/70 hover:bg-canvas cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-[13.5px]">
              <p className="text-[12.5px] text-teal-deep/70">
                {visitDate} · {pricing.session?.name} · {pricing.seasonLabel}
              </p>

              <div className="rounded-xl bg-canvas/70 p-3.5 space-y-1.5">
                <p className="font-semibold text-teal-deep">
                  Admission ({pricing.totalGuests} guests) — {formatPHP(pricing.admissionSubtotal)}
                </p>
                {pricing.admissionLines.map((line) => (
                  <div key={line.categoryId} className="flex justify-between text-[12.5px] text-teal-deep/80">
                    <span>
                      {line.count} × {line.name} ({formatPHP(line.unitPrice)})
                    </span>
                    <span className="font-medium">{formatPHP(line.subtotal)}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-start justify-between border-t border-stone-line pt-3">
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/55">
                    Selected Cottage
                  </span>
                  <p className="font-semibold text-teal-deep">
                    {pricing.cottageLine
                      ? `${pricing.cottageLine.name} (${pricing.cottageLine.code})`
                      : 'No cottage selected yet'}
                  </p>
                </div>
                <strong>{formatPHP(pricing.cottageSubtotal)}</strong>
              </div>

              <div className="border-t border-stone-line pt-3 space-y-1.5">
                <div className="flex justify-between font-semibold text-[15px]">
                  <span>Estimated Total</span>
                  <span>{formatPHP(pricing.totalAmount)}</span>
                </div>
                <div className="flex justify-between text-teal-booking font-semibold">
                  <span>Deposit Due ({settings.deposit_percent}%)</span>
                  <span>{formatPHP(pricing.depositRequired)}</span>
                </div>
                <div className="flex justify-between text-[12.5px] text-teal-deep/65">
                  <span>Balance at Reception</span>
                  <span>{formatPHP(pricing.balanceOnArrival)}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setMobileSummaryOpen(false)}
                className="btn-outline-sand flex-1 !py-2.5"
              >
                Close
              </button>
              {step === 1 && selectedCottageId && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileSummaryOpen(false);
                    setStep(2);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="btn-sand flex-1 !py-2.5"
                >
                  Continue →
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
