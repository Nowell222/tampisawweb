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
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  Hourglass,
  Minus,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  calculateResortPricing,
  findApplicableCottageRate,
  formatPHP,
  formatTime12h,
  getTodayManilaISO,
  resolveSeasonForDate,
} from '@/lib/pricing';
import { StatusBadge } from '@/components/StatusBadge';
import type {
  Addon,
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
  addons: Addon[];
  profile: Profile | null;
  userId: string | null;
  initialDate?: string;
  initialSessionId?: number;
  initialCottageId?: number | null;
  initialCounts?: Record<string, number>;
}

const SERVICE_SLOTS_BY_SESSION: Record<string, string[]> = {
  morning: ['08:00 AM', '09:30 AM', '10:30 AM'],
  afternoon: ['01:00 PM', '02:30 PM', '04:00 PM'],
  whole_day: ['09:00 AM', '11:30 AM', '02:00 PM', '04:00 PM'],
  sunset_night: ['05:30 PM', '07:00 PM', '08:00 PM'],
};

const ADDON_CATEGORY_LABELS: Record<Addon['category'], string> = {
  spa_wellness: 'Spa & Riverside Wellbeing',
  dining: 'Heritage Dining & Grilling',
  equipment: 'Linens, Lockers & Swim Gear',
  experience: 'Guided Spring Experiences',
};

export function ReservationFlowClient({
  settings,
  categories,
  sessions,
  specialDates,
  admissionRules,
  cottages,
  cottageRules,
  addons,
  profile,
  userId,
  initialDate,
  initialSessionId,
  initialCottageId = null,
  initialCounts,
}: ReservationFlowClientProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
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

  // Grouped category active pill state (Exact Banyan Tree SynXis grouped variant pill UX!)
  const cottageGroups = useMemo(() => {
    const map = new Map<string, Cottage[]>();
    for (const c of cottages) {
      if (!c.reservation_eligible) continue;
      const list = map.get(c.category) ?? [];
      list.push(c);
      map.set(c.category, list);
    }
    return Array.from(map.entries());
  }, [cottages]);

  const [activePillByCategory, setActivePillByCategory] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const [cat, list] of cottageGroups) {
      const preselected = list.find((c) => c.id === initialCottageId);
      init[cat] = preselected?.id ?? list[0]?.id;
    }
    return init;
  });

  const [selectedCottageId, setSelectedCottageId] = useState<number | null>(initialCottageId);
  const [expandedSessionsFor, setExpandedSessionsFor] = useState<Record<number, boolean>>({});

  // Multi-facet Filter Drawer (Banyan SynXis 9-facet pattern adapted to resort)
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'lowest' | 'highest' | 'capacity'>('lowest');
  const [filterZone, setFilterZone] = useState<string>('All');
  const [filterAmenities, setFilterAmenities] = useState<string[]>([]);
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Live availability from Postgres RPC
  const [availability, setAvailability] = useState<Record<number, CottageAvailabilityRow>>({});
  const [loadingAvail, setLoadingAvail] = useState(false);

  // Step 2: Inline Add-on Configurator State (Banyan Samui /addons UX!)
  const [selectedAddons, setSelectedAddons] = useState<
    Array<{ addonId: number; quantity: number; serviceSlot?: string }>
  >([]);
  const [openAddonTrayId, setOpenAddonTrayId] = useState<number | null>(null);
  const [trayQty, setTrayQty] = useState(1);
  const [traySlot, setTraySlot] = useState('');

  // Cart expandable disclosures
  const [showAdmissionDetails, setShowAdmissionDetails] = useState(true);

  // Step 3: Guest Details & Hold Submission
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

  // Step 4: Created Reservation + Hold Timer + Proof of Payment Upload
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
        selectedAddons,
        categories,
        sessions,
        specialDates,
        admissionRules,
        cottages,
        cottageRules,
        addons,
        depositPercent: Number(settings.deposit_percent),
      }),
    [
      visitDate,
      sessionId,
      counts,
      selectedCottageId,
      selectedAddons,
      categories,
      sessions,
      specialDates,
      admissionRules,
      cottages,
      cottageRules,
      addons,
      settings.deposit_percent,
    ]
  );

  const { seasonType } = resolveSeasonForDate(visitDate, specialDates);
  const currentSession = sessions.find((s) => s.id === sessionId) ?? sessions[0];
  const serviceSlots = SERVICE_SLOTS_BY_SESSION[currentSession?.code ?? 'morning'] ?? [
    '09:00 AM',
    '11:00 AM',
    '02:00 PM',
  ];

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

  const filteredGroups = useMemo(() => {
    const groups = cottageGroups
      .map(([catName, list]) => {
        const passing = list.filter((c) => {
          if (filterZone !== 'All' && c.zone !== filterZone) return false;
          if (filterAmenities.length > 0 && !filterAmenities.every((a) => c.amenities.includes(a))) {
            return false;
          }
          if (onlyAvailable && availability[c.id] && !availability[c.id].is_available) return false;
          return true;
        });
        return [catName, passing] as [string, Cottage[]];
      })
      .filter(([, list]) => list.length > 0);

    groups.sort((a, b) => {
      const activeA = a[1].find((c) => c.id === activePillByCategory[a[0]]) ?? a[1][0];
      const activeB = b[1].find((c) => c.id === activePillByCategory[b[0]]) ?? b[1][0];
      if (sortBy === 'capacity') return activeB.max_capacity - activeA.max_capacity;
      const pA = getCottagePrice(activeA.id);
      const pB = getCottagePrice(activeB.id);
      return sortBy === 'lowest' ? pA - pB : pB - pA;
    });

    return groups;
  }, [
    cottageGroups,
    filterZone,
    filterAmenities,
    onlyAvailable,
    availability,
    sortBy,
    activePillByCategory,
    sessionId,
    visitDate,
    seasonType,
  ]);

  function openAddonConfigurator(addon: Addon) {
    const existing = selectedAddons.find((a) => a.addonId === addon.id);
    setOpenAddonTrayId(addon.id);
    setTrayQty(existing?.quantity ?? (addon.pricing_mode === 'per_person' ? Math.max(1, pricing.capacityHeadcount) : 1));
    setTraySlot(existing?.serviceSlot ?? (addon.requires_service_slot ? serviceSlots[0] : ''));
  }

  function saveAddonFromTray(addon: Addon) {
    setSelectedAddons((prev) => {
      const without = prev.filter((a) => a.addonId !== addon.id);
      return [
        ...without,
        {
          addonId: addon.id,
          quantity: trayQty,
          serviceSlot: addon.requires_service_slot ? traySlot : undefined,
        },
      ];
    });
    setOpenAddonTrayId(null);
  }

  function removeAddon(addonId: number) {
    setSelectedAddons((prev) => prev.filter((a) => a.addonId !== addonId));
  }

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
      p_selected_addons: pricing.addonLines,
      p_rate_snapshot: {
        seasonType: pricing.seasonType,
        seasonLabel: pricing.seasonLabel,
        sessionName: pricing.session?.name,
        admissionLines: pricing.admissionLines,
        cottageLine: pricing.cottageLine,
        addonLines: pricing.addonLines,
      },
      p_admission_subtotal: pricing.admissionSubtotal,
      p_cottage_subtotal: pricing.cottageSubtotal,
      p_addons_subtotal: pricing.addonsSubtotal,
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
    setStep(4);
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
      .update({ status: 'payment_verification' })
      .eq('id', createdRes.id);

    setCreatedRes((prev) =>
      prev ? { ...prev, status: 'payment_verification', payment_status: 'for_verification' } : prev
    );
    setUploadingProof(false);
    setProofDone(true);
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const addonsByCategory = useMemo(() => {
    const map = new Map<Addon['category'], Addon[]>();
    for (const a of addons) {
      const list = map.get(a.category) ?? [];
      list.push(a);
      map.set(a.category, list);
    }
    return Array.from(map.entries());
  }, [addons]);

  return (
    <div className="space-y-8">
      {/* Editable Top Search Strip (Exact Banyan SynXis Booking Engine Top Strip) */}
      {step < 4 && (
        <div className="border border-stone-line bg-white p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end">
            <div className="md:col-span-3">
              <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-teal-deep/65 mb-1">
                <Calendar className="h-3.5 w-3.5 text-sand-dark" /> Visit Date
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
              <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-teal-deep/65 mb-1">
                <Clock className="h-3.5 w-3.5 text-sand-dark" /> Time Session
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
              <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-teal-deep/65 mb-1">
                <Users className="h-3.5 w-3.5 text-sand-dark" /> Guest Categories ({pricing.totalGuests} total · {pricing.capacityHeadcount} capacity)
              </span>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="inline-flex items-center gap-1.5 border border-stone-line bg-canvas/50 px-2.5 py-1.5 text-[12.5px]"
                  >
                    <span className="font-medium text-teal-deep">{cat.name.split(' ')[0]}</span>
                    <button
                      type="button"
                      onClick={() => adjustCount(cat.code, -1)}
                      className="flex h-5 w-5 items-center justify-center border border-stone-line bg-white hover:border-teal-deep cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-4 text-center font-semibold">{counts[cat.code] ?? 0}</span>
                    <button
                      type="button"
                      onClick={() => adjustCount(cat.code, 1)}
                      className="flex h-5 w-5 items-center justify-center border border-stone-line bg-white hover:border-teal-deep cursor-pointer"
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

      {/* Step Progression Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-line pb-4">
        <div className="flex flex-wrap items-center gap-6">
          {(
            [
              { n: 1, label: '01 · Select a Cottage' },
              { n: 2, label: '02 · Add to Your Stay' },
              { n: 3, label: '03 · Review & Hold' },
              { n: 4, label: '04 · Deposit & Pass' },
            ] as const
          ).map((item) => (
            <button
              key={item.n}
              type="button"
              disabled={item.n === 4 || (item.n > 1 && !selectedCottageId) || step === 4}
              onClick={() => setStep(item.n)}
              className={`font-display text-[13.5px] font-semibold uppercase tracking-[0.16em] transition cursor-pointer disabled:cursor-default ${
                step === item.n
                  ? 'text-bronze underline underline-offset-8 decoration-sand decoration-2'
                  : step > item.n
                    ? 'text-teal-booking'
                    : 'text-teal-deep/40'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {step === 2 && (
          <button
            type="button"
            onClick={() => setStep(3)}
            className="font-display text-[13px] font-semibold uppercase tracking-[0.16em] text-sand-dark hover:text-teal-deep cursor-pointer"
          >
            Continue to Checkout →
          </button>
        )}
      </div>

      {/* Main Split: Left 8 cols (Flow) + Right 4 cols (Persistent Live Cart) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        <div className={step === 4 ? 'lg:col-span-12' : 'lg:col-span-8 space-y-6'}>
          {/* ============================================================== */}
          {/* STEP 1: SELECT A COTTAGE (Banyan SynXis Grouped Variant Pills) */}
          {/* ============================================================== */}
          {step === 1 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-[28px] font-bold uppercase tracking-[0.12em] text-bronze">
                    Select a Cottage
                  </h2>
                  <p className="text-[13.5px] text-teal-deep/70">
                    {loadingAvail
                      ? 'Verifying live cottage availability...'
                      : 'Switch layouts inside each category using the pills below.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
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
                    className="inline-flex items-center gap-2 border border-stone-line bg-white px-4 py-2 font-display text-[12.5px] font-semibold uppercase tracking-[0.14em] text-teal-deep hover:border-teal-deep cursor-pointer"
                  >
                    <Filter className="h-3.5 w-3.5 text-sand-dark" />
                    Filters {filterAmenities.length > 0 || filterZone !== 'All' || onlyAvailable ? '•' : ''}
                  </button>
                </div>
              </div>

              {/* Multi-Facet Filter Drawer */}
              {filtersOpen && (
                <div className="border border-stone-line bg-white p-6 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/65 mb-1">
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
                      <label className="flex items-center gap-2.5 border border-stone-line px-4 py-2.5 text-[13.5px] w-full cursor-pointer">
                        <input
                          type="checkbox"
                          checked={onlyAvailable}
                          onChange={(e) => setOnlyAvailable(e.target.checked)}
                          className="accent-teal-deep"
                        />
                        <span>Available cottages only</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <span className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/65 mb-2">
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
                            className={`border px-3 py-1 text-[12px] cursor-pointer ${
                              active
                                ? 'border-teal-deep bg-teal-deep text-white'
                                : 'border-stone-line bg-canvas/50 text-teal-deep'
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

              {/* Grouped Category Cards with Banyan Horizontal Variant Pills */}
              <div className="space-y-6">
                {filteredGroups.map(([categoryName, list]) => {
                  const activeCottage =
                    list.find((c) => c.id === activePillByCategory[categoryName]) ?? list[0];
                  const av = availability[activeCottage.id];
                  const isAvailable = av ? av.is_available : activeCottage.status === 'available';
                  const exceedsCapacity =
                    activeCottage.strict_capacity &&
                    pricing.capacityHeadcount > activeCottage.max_capacity;
                  const unitRate = getCottagePrice(activeCottage.id);
                  const isSelected = selectedCottageId === activeCottage.id;
                  const expanded = !!expandedSessionsFor[activeCottage.id];

                  return (
                    <div
                      key={categoryName}
                      className={`border bg-white transition ${
                        isSelected ? 'border-teal-deep ring-1 ring-teal-deep' : 'border-stone-line'
                      }`}
                    >
                      {/* Category Header + Horizontal Variant Pills */}
                      <div className="border-b border-stone-line bg-canvas/50 px-6 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display text-[17px] font-bold uppercase tracking-[0.16em] text-teal-booking">
                            {categoryName}
                          </h3>
                          <span className="text-[12px] text-teal-deep/65">
                            {list.length} {list.length === 1 ? 'unit' : 'units'} in category
                          </span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {list.map((variant) => {
                            const pillActive = variant.id === activeCottage.id;
                            const vAvail = availability[variant.id]?.is_available ?? true;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                onClick={() =>
                                  setActivePillByCategory((prev) => ({
                                    ...prev,
                                    [categoryName]: variant.id,
                                  }))
                                }
                                className={`border px-3.5 py-1.5 text-[12.5px] font-medium transition cursor-pointer ${
                                  pillActive
                                    ? 'border-sand bg-sand text-white'
                                    : 'border-stone-line bg-white text-teal-deep hover:border-sand'
                                }`}
                              >
                                {variant.name} ({variant.code}){!vAvail ? ' · Booked' : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Active Variant Body */}
                      <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
                        <div className="relative aspect-[16/10] overflow-hidden bg-teal-deep md:col-span-5">
                          <Image
                            src={activeCottage.images[0] || '/images/springfront-pavilion.jpg'}
                            alt={activeCottage.name}
                            fill
                            sizes="(max-width: 768px) 100vw, 35vw"
                            className="object-cover"
                          />
                          <div className="absolute left-3 top-3">
                            <StatusBadge status={isAvailable ? 'available' : 'reserved'} />
                          </div>
                        </div>

                        <div className="md:col-span-7 flex flex-col justify-between">
                          <div>
                            <h4 className="font-display text-[25px] font-medium text-teal-deep">
                              {activeCottage.name}
                            </h4>
                            <p className="mt-1 text-[13px] font-medium text-teal-booking">
                              Max Guests {activeCottage.max_capacity} • {activeCottage.size_sqm} sqm •{' '}
                              {activeCottage.view_label} • {activeCottage.zone}
                            </p>
                            <p className="mt-2.5 text-[13.5px] leading-relaxed text-teal-deep/75">
                              {activeCottage.description}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {activeCottage.amenities.map((am) => (
                                <span
                                  key={am}
                                  className="border border-stone-line bg-canvas/40 px-2 py-0.5 text-[11px] text-teal-deep/80"
                                >
                                  {am}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Capacity or Availability Warning */}
                          {exceedsCapacity && (
                            <div className="mt-4 flex items-center gap-2 border border-[#E8BEBE] bg-[#FBEAEA] px-3.5 py-2.5 text-[12.5px] text-[#8B2C2C]">
                              <AlertTriangle className="h-4 w-4 shrink-0" />
                              <span>
                                Your group ({pricing.capacityHeadcount} capacity-counted guests)
                                exceeds this cottage&apos;s strict maximum of {activeCottage.max_capacity}.
                                Choose a larger villa or reduce guest count.
                              </span>
                            </div>
                          )}

                          {!isAvailable && av && (
                            <div className="mt-4 flex items-center gap-2 border border-[#E7CFA1] bg-[#FBF3E4] px-3.5 py-2.5 text-[12.5px] text-[#7D5211]">
                              <Hourglass className="h-4 w-4 shrink-0" />
                              <span>Unavailable for this session: {av.unavailable_reason}.</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Lead Session Rate Row + View More Sessions Toggle (Exact Banyan SynXis Rate Row Pattern) */}
                      <div className="border-t border-stone-line px-6 py-4">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="font-medium text-teal-deep">
                              {currentSession?.name} ({formatTime12h(currentSession?.start_time ?? '')}–
                              {formatTime12h(currentSession?.end_time ?? '')})
                            </p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-3 text-[12.5px] text-teal-deep/70">
                              <span className="inline-flex items-center gap-1 text-[#14594C]">
                                <Check className="h-3.5 w-3.5" /> Free cancel ≥ 48h prior
                              </span>
                              <span>· {settings.deposit_percent}% deposit to confirm</span>
                              <span>· {pricing.seasonLabel}</span>
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-4 sm:justify-end">
                            <div className="text-right">
                              <span className="block font-display text-[24px] font-semibold text-teal-deep">
                                {formatPHP(unitRate)}
                              </span>
                              <span className="block text-[11px] uppercase tracking-[0.1em] text-teal-deep/60">
                                Cottage Rate · {activeCottage.pricing_basis.replace('_', ' ')}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={!isAvailable || exceedsCapacity || pricing.isClosedDate}
                              onClick={() => {
                                setSelectedCottageId(activeCottage.id);
                                setStep(2);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="btn-sand !px-6 !py-3 !text-[13px]"
                            >
                              {isSelected ? 'Selected · Next' : 'Select Cottage'}
                            </button>
                          </div>
                        </div>

                        {/* Progressive Compare Other Sessions Toggle */}
                        <div className="mt-3 border-t border-stone-line/60 pt-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSessionsFor((prev) => ({
                                ...prev,
                                [activeCottage.id]: !prev[activeCottage.id],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.12em] text-teal-booking hover:text-sand-dark cursor-pointer"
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
                            <div className="mt-3 divide-y divide-stone-line/60 border border-stone-line/70 bg-canvas/35">
                              {sessions
                                .filter((s) => s.id !== sessionId)
                                .map((other) => {
                                  const rate = getCottagePrice(activeCottage.id, other.id);
                                  return (
                                    <div
                                      key={other.id}
                                      className="flex items-center justify-between px-4 py-2.5 text-[13px]"
                                    >
                                      <div>
                                        <span className="font-medium text-teal-deep">{other.name}</span>{' '}
                                        <span className="text-teal-deep/65">
                                          ({formatTime12h(other.start_time)}–{formatTime12h(other.end_time)})
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-4">
                                        <strong>{formatPHP(rate)}</strong>
                                        <button
                                          type="button"
                                          onClick={() => setSessionId(other.id)}
                                          className="text-[11.5px] font-display font-semibold uppercase tracking-[0.14em] text-sand-dark hover:underline cursor-pointer"
                                        >
                                          Switch Session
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
            </>
          )}

          {/* ============================================================== */}
          {/* STEP 2: ADD TO YOUR STAY (Exact Banyan Samui Inline Tray UX!)  */}
          {/* ============================================================== */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="mb-1 inline-flex items-center gap-1.5 text-[12px] font-display uppercase tracking-[0.14em] text-teal-deep/70 hover:text-teal-deep cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back to Cottages
                  </button>
                  <h2 className="font-display text-[30px] font-bold uppercase tracking-[0.12em] text-bronze">
                    Add to Your Stay
                  </h2>
                  <p className="text-[14px] text-teal-deep/75">
                    Enhance your spring session with riverside Hilot wellness, Heritage Boodle dining,
                    or linen &amp; grill packages. All add-ons are optional.
                  </p>
                </div>
              </div>

              {addonsByCategory.map(([catKey, list]) => (
                <div key={catKey} className="border border-stone-line bg-canvas/70 p-5 sm:p-6 space-y-4">
                  <h3 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
                    {ADDON_CATEGORY_LABELS[catKey]}
                  </h3>

                  <div className="space-y-4">
                    {list.map((addon) => {
                      const existing = selectedAddons.find((s) => s.addonId === addon.id);
                      const trayOpen = openAddonTrayId === addon.id;

                      return (
                        <div key={addon.id} className="border border-stone-line bg-white">
                          <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-12 items-center">
                            <div className="relative aspect-[16/10] overflow-hidden bg-teal-deep sm:col-span-4">
                              <Image
                                src={addon.image_url || '/images/spring-pool.jpg'}
                                alt={addon.name}
                                fill
                                sizes="(max-width: 768px) 100vw, 25vw"
                                className="object-cover"
                              />
                            </div>

                            <div className="sm:col-span-5">
                              <h4 className="font-display text-[20px] font-medium text-teal-deep">
                                {addon.name}
                              </h4>
                              <p className="mt-1 text-[13px] text-teal-deep/75">{addon.description}</p>
                              <ul className="mt-2.5 space-y-1 text-[12.5px] text-teal-deep/80">
                                {addon.inclusions.map((inc, idx) => (
                                  <li key={idx} className="flex items-start gap-1.5">
                                    <Check className="h-3.5 w-3.5 text-sand-dark shrink-0 mt-0.5" />
                                    <span>{inc}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="sm:col-span-3 flex flex-row sm:flex-col items-center sm:items-end justify-between gap-3">
                              <div className="text-left sm:text-right">
                                <span className="block font-display text-[22px] font-semibold text-teal-deep">
                                  {formatPHP(Number(addon.price))}
                                </span>
                                <span className="text-[11px] uppercase tracking-[0.1em] text-teal-deep/60">
                                  {addon.pricing_mode.replace('_', ' ')}
                                </span>
                              </div>

                              {existing ? (
                                <div className="flex flex-col items-end gap-1.5">
                                  <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-[#14594C]">
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Added (×{existing.quantity})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => openAddonConfigurator(addon)}
                                    className="btn-outline-sand !px-4 !py-1.5 !text-[11.5px]"
                                  >
                                    Edit Details
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openAddonConfigurator(addon)}
                                  className="btn-sand !px-5 !py-2.5 !text-[12px]"
                                >
                                  Add Details
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Banyan Inline Zero-Reload Configurator Tray */}
                          {trayOpen && (
                            <div className="border-t border-stone-line bg-cream/70 p-5">
                              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                                <div>
                                  <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-deep/70 mb-2">
                                    Quantity ({addon.pricing_mode.replace('_', ' ')})
                                  </span>
                                  <div className="inline-flex items-center border border-stone-line bg-white">
                                    <button
                                      type="button"
                                      onClick={() => setTrayQty((q) => Math.max(1, q - 1))}
                                      className="px-3.5 py-2 text-teal-deep hover:bg-canvas cursor-pointer"
                                    >
                                      <Minus className="h-4 w-4" />
                                    </button>
                                    <span className="w-12 text-center font-semibold">{trayQty}</span>
                                    <button
                                      type="button"
                                      onClick={() => setTrayQty((q) => Math.min(20, q + 1))}
                                      className="px-3.5 py-2 text-teal-deep hover:bg-canvas cursor-pointer"
                                    >
                                      <Plus className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>

                                {addon.requires_service_slot && (
                                  <div>
                                    <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-deep/70 mb-2">
                                      Preferred Service Slot ({currentSession?.name})
                                    </span>
                                    <div className="flex flex-wrap gap-2">
                                      {serviceSlots.map((slot) => (
                                        <button
                                          key={slot}
                                          type="button"
                                          onClick={() => setTraySlot(slot)}
                                          className={`border px-3 py-1.5 text-[12.5px] font-medium transition cursor-pointer ${
                                            traySlot === slot
                                              ? 'border-teal-deep bg-canvas font-semibold text-teal-deep'
                                              : 'border-stone-line bg-white text-teal-deep/75 hover:border-teal-deep'
                                          }`}
                                        >
                                          {slot}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-line/70 pt-4">
                                <div className="text-[14px]">
                                  Subtotal:{' '}
                                  <strong className="font-display text-[20px] text-teal-deep">
                                    {formatPHP(Number(addon.price) * trayQty)}
                                  </strong>
                                </div>
                                <div className="flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => setOpenAddonTrayId(null)}
                                    className="text-[12.5px] uppercase tracking-[0.12em] text-teal-deep/70 hover:text-teal-deep cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => saveAddonFromTray(addon)}
                                    className="btn-sand !px-6 !py-2.5 !text-[12.5px]"
                                  >
                                    Add to My Stay
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(1)} className="btn-outline-sand">
                  ← Back to Cottages
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep(3);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="btn-sand"
                >
                  Continue to Checkout →
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 3: GUEST DETAILS, POLICIES & PLACE TEMPORARY HOLD         */}
          {/* ============================================================== */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="mb-1 inline-flex items-center gap-1.5 text-[12px] font-display uppercase tracking-[0.14em] text-teal-deep/70 hover:text-teal-deep cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Add-Ons
                </button>
                <h2 className="font-display text-[30px] font-bold uppercase tracking-[0.12em] text-bronze">
                  Checkout &amp; Temporary Hold
                </h2>
              </div>

              {!userId ? (
                <div className="border border-stone-line bg-white p-8">
                  <h3 className="font-display text-[22px] font-semibold uppercase tracking-[0.12em] text-teal-deep">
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
                  <div className="border border-stone-line bg-white p-7 space-y-4">
                    <h3 className="font-display text-[18px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
                      Main Guest / Representative Details
                    </h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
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
                        <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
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
                      <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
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
                      <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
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
                  <div className="border border-stone-line bg-white p-7 space-y-4">
                    <h3 className="font-display text-[18px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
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

                    <label className="flex items-start gap-3 border border-stone-line bg-cream/60 p-4 text-[13.5px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={policyAgreed}
                        onChange={(e) => setPolicyAgreed(e.target.checked)}
                        className="mt-1 accent-teal-deep h-4 w-4"
                      />
                      <span>
                        I have reviewed the natural-water pool safety rules, cancellation policy, and
                        understand that my reservation is subject to deposit verification by resort
                        staff.
                      </span>
                    </label>

                    {submitError && (
                      <div className="border border-[#E8BEBE] bg-[#FBEAEA] p-4 text-[13.5px] text-[#8B2C2C]">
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
          {/* STEP 4: HOLD CONFIRMED + QR PASS + UPLOAD PROOF OF PAYMENT     */}
          {/* ============================================================== */}
          {step === 4 && createdRes && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Left: Booking Pass + QR + Hold Timer */}
              <div className="lg:col-span-6 border border-stone-line bg-white p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-line pb-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-sand-dark font-display font-semibold">
                      Advance Cottage Reservation
                    </p>
                    <h2 className="font-display text-[30px] font-bold tracking-[0.08em] text-teal-deep">
                      {createdRes.booking_ref}
                    </h2>
                  </div>
                  <StatusBadge status={createdRes.status} />
                </div>

                {createdRes.status === 'pending_payment' && (
                  <div className="flex items-center justify-between border border-[#E7CFA1] bg-[#FBF3E4] p-4 text-[#7D5211]">
                    <div className="flex items-center gap-2.5 text-[13.5px]">
                      <Hourglass className="h-5 w-5 shrink-0" />
                      <div>
                        <strong>Temporary Cottage Hold Active</strong>
                        <p className="text-[12.5px]">
                          Upload your deposit proof before timer expires to prevent auto-release.
                        </p>
                      </div>
                    </div>
                    <span className="font-display text-[26px] font-bold tabular-nums">
                      {mm}:{ss}
                    </span>
                  </div>
                )}

                <div className="flex flex-col items-center gap-4 border border-stone-line bg-canvas/40 p-6 sm:flex-row">
                  <div className="bg-white p-3 border border-stone-line">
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
                      <strong>Group Size:</strong> {createdRes.total_guests} guests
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
                  {Number(createdRes.addons_subtotal) > 0 && (
                    <div className="flex justify-between">
                      <span>Selected Add-Ons</span>
                      <span>{formatPHP(Number(createdRes.addons_subtotal))}</span>
                    </div>
                  )}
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
                  <button type="button" onClick={() => window.print()} className="btn-outline-sand !py-2.5 !px-5 !text-[12px]">
                    <Printer className="h-4 w-4" /> Print Pass
                  </button>
                  <Link href="/portal" className="btn-teal !py-2.5 !px-5 !text-[12px]">
                    Go to My Guest Portal
                  </Link>
                </div>
              </div>

              {/* Right: Payment Instructions & Manual Proof Upload */}
              <div className="lg:col-span-6 border border-stone-line bg-white p-8 space-y-6">
                <h3 className="font-display text-[22px] font-semibold uppercase tracking-[0.14em] text-teal-deep">
                  Submit Deposit Proof for Verification
                </h3>

                {proofDone ? (
                  <div className="border border-[#B8DDD5] bg-[#E6F3F0] p-6 text-[#14594C] space-y-3">
                    <div className="flex items-center gap-2 font-display text-[20px] font-semibold uppercase tracking-[0.1em]">
                      <ShieldCheck className="h-5 w-5" />
                      Payment Proof Submitted
                    </div>
                    <p className="text-[14px]">
                      Your payment record is now marked <strong>For Verification</strong>. Our
                      reception &amp; cashier staff will verify settlement and update your
                      reservation status to <strong>Confirmed</strong>. Track live updates anytime in
                      your Guest Portal.
                    </p>
                    <Link href="/portal" className="btn-sand mt-2 !py-2.5 !px-6 !text-[12.5px]">
                      View Status in My Portal
                    </Link>
                  </div>
                ) : (
                  <form onSubmit={handleUploadProof} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPayMethod('gcash')}
                        className={`border p-3 text-left text-[13px] cursor-pointer ${
                          payMethod === 'gcash'
                            ? 'border-sand bg-cream font-semibold'
                            : 'border-stone-line'
                        }`}
                      >
                        <span className="block uppercase font-display tracking-[0.14em] text-[12px]">
                          GCash E-Wallet
                        </span>
                        <span className="text-[12px] text-teal-deep/70">
                          {settings.payment_instructions?.gcash?.account_number}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayMethod('bank_transfer')}
                        className={`border p-3 text-left text-[13px] cursor-pointer ${
                          payMethod === 'bank_transfer'
                            ? 'border-sand bg-cream font-semibold'
                            : 'border-stone-line'
                        }`}
                      >
                        <span className="block uppercase font-display tracking-[0.14em] text-[12px]">
                          Bank Transfer
                        </span>
                        <span className="text-[12px] text-teal-deep/70">
                          {settings.payment_instructions?.bank_transfer?.bank_name}
                        </span>
                      </button>
                    </div>

                    <div className="border border-stone-line bg-canvas/50 p-4 text-[13px] space-y-1">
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
                        <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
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
                        <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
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
                      <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                        Upload Receipt / Screenshot (JPG, PNG, WEBP, PDF — max 5MB) *
                      </label>
                      <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-sand bg-cream/40 p-5 text-[13.5px] text-teal-deep hover:bg-cream">
                        <Upload className="h-4 w-4 text-sand-dark" />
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
                      <div className="border border-[#E8BEBE] bg-[#FBEAEA] p-3 text-[13px] text-[#8B2C2C]">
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
        {/* PERSISTENT RIGHT-HAND LIVE CART SIDEBAR (Exact Banyan Pattern) */}
        {/* ============================================================== */}
        {step < 4 && (
          <aside className="lg:col-span-4 lg:sticky lg:top-[128px] space-y-5">
            <div className="border border-stone-line bg-white">
              <div className="border-b border-stone-line bg-teal-deep px-6 py-4 text-white">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[13px] font-semibold uppercase tracking-[0.18em] text-sand">
                    Your Sanctuary Cart
                  </span>
                  <span className="text-[12px] text-white/75">
                    {(pricing.cottageLine ? 1 : 0) + pricing.addonLines.length} item(s)
                  </span>
                </div>
                <p className="mt-1 font-display text-[28px] font-semibold">
                  {formatPHP(pricing.totalAmount)}
                </p>
                <p className="text-[11.5px] text-white/75">
                  {visitDate} · {pricing.session?.name} · {pricing.seasonLabel}
                </p>
              </div>

              <div className="p-6 space-y-5 text-[13.5px]">
                {/* Admission Breakdown (Expandable like Banyan per-night rates) */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAdmissionDetails((v) => !v)}
                    className="flex w-full items-center justify-between font-medium text-teal-deep cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      Admission ({pricing.totalGuests} guests)
                      {showAdmissionDetails ? (
                        <ChevronUp className="h-3.5 w-3.5 text-sand-dark" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-sand-dark" />
                      )}
                    </span>
                    <strong>{formatPHP(pricing.admissionSubtotal)}</strong>
                  </button>

                  {showAdmissionDetails && (
                    <div className="mt-2 space-y-1.5 border-l-2 border-sand/50 pl-3 text-[12.5px] text-teal-deep/75">
                      {pricing.admissionLines.map((line) => (
                        <div key={line.categoryId} className="flex justify-between gap-2">
                          <span>
                            {line.count} × {line.name} ({formatPHP(line.unitPrice)})
                            {line.requiresProof ? ' *ID' : ''}
                          </span>
                          <span>{formatPHP(line.subtotal)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Selected Cottage */}
                <div className="border-t border-stone-line/70 pt-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/60">
                        Selected Cottage
                      </span>
                      {pricing.cottageLine ? (
                        <>
                          <p className="font-medium text-teal-deep">
                            {pricing.cottageLine.name} ({pricing.cottageLine.code})
                          </p>
                          <button
                            type="button"
                            onClick={() => setStep(1)}
                            className="text-[11.5px] text-sand-dark hover:underline cursor-pointer"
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

                {/* Selected Add-Ons */}
                {pricing.addonLines.length > 0 && (
                  <div className="border-t border-stone-line/70 pt-4 space-y-2.5">
                    <span className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/60">
                      Add-Ons &amp; Experiences
                    </span>
                    {pricing.addonLines.map((item) => (
                      <div key={item.addonId} className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-teal-deep">{item.name}</p>
                          <p className="text-[12px] text-teal-deep/65">
                            Qty: {item.quantity}
                            {item.serviceSlot ? ` · ${item.serviceSlot}` : ''}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeAddon(item.addonId)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#8B2C2C] hover:underline cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" /> Remove
                          </button>
                        </div>
                        <strong>{formatPHP(item.subtotal)}</strong>
                      </div>
                    ))}
                  </div>
                )}

                {/* Deposit & Balance Summary */}
                <div className="border-t border-stone-line pt-4 space-y-1.5">
                  <div className="flex justify-between font-semibold text-[15px] text-teal-deep">
                    <span>Estimated Total</span>
                    <span>{formatPHP(pricing.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-[13px] text-teal-booking font-medium">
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
                    className="btn-sand w-full !py-3 !text-[12.5px]"
                  >
                    Continue to Add-Ons →
                  </button>
                )}
                {step === 2 && (
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="btn-sand w-full !py-3 !text-[12.5px]"
                  >
                    Proceed to Checkout →
                  </button>
                )}
              </div>
            </div>

            {/* Banyan Purpose & Direct-Booking Reinforcement Card */}
            <div className="border border-stone-line bg-teal-deep p-5 text-white text-[13px]">
              <p className="font-display text-[12px] font-semibold uppercase tracking-[0.18em] text-sand">
                Direct Resort Guarantee
              </p>
              <p className="mt-1.5 text-white/80 leading-relaxed">
                Zero third-party booking commissions. Your cottage slot is protected at the database
                level against double-booking for {settings.hold_expiry_minutes} minutes once placed on
                hold.
              </p>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
