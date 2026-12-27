'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  CheckCheck,
  CheckCircle2,
  Clock,
  Droplets,
  ExternalLink,
  FileText,
  Hourglass,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Printer,
  QrCode,
  RotateCcw,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  formatGuestCount,
  formatManilaDateTime,
  formatManilaTime,
  formatPaymentMethod,
  formatPHP,
} from '@/lib/pricing';
import { StatusBadge } from '@/components/StatusBadge';
import { RatesAndPoliciesTabs } from '@/components/RatesAndPoliciesTabs';

function makeRefSuffix(digits: number): string {
  return Date.now().toString().slice(-digits);
}

function makeUploadStamp(): number {
  return Date.now();
}
import type {
  AdmissionRateRule,
  Cottage,
  CottageRateRule,
  GuestCategory,
  NotificationItem,
  Payment,
  Profile,
  Receipt,
  Reservation,
  ResortSettings,
  TimeSession,
  Visit,
  WalkinSubmission,
} from '@/types/resort';

export type PortalTab =
  | 'overview'
  | 'reservations'
  | 'visits'
  | 'payments'
  | 'notifications'
  | 'rates'
  | 'profile';

interface GuestPortalClientProps {
  settings: ResortSettings;
  profile: Profile;
  reservations: Reservation[];
  walkins: WalkinSubmission[];
  visits: Visit[];
  payments: Payment[];
  receipts: Receipt[];
  notifications: NotificationItem[];
  cottages: Cottage[];
  sessions: TimeSession[];
  categories: GuestCategory[];
  admissionRules: AdmissionRateRule[];
  cottageRules: CottageRateRule[];
  initialTab?: PortalTab;
}

export function GuestPortalClient({
  settings,
  profile: initialProfile,
  reservations: initialReservations,
  walkins: initialWalkins,
  visits,
  payments: initialPayments,
  receipts,
  notifications: initialNotifications,
  cottages,
  sessions,
  categories,
  admissionRules,
  cottageRules,
  initialTab = 'overview',
}: GuestPortalClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTab = searchParams.get('tab');
  const validTabs: PortalTab[] = [
    'overview',
    'reservations',
    'visits',
    'payments',
    'notifications',
    'rates',
    'profile',
  ];
  const tab: PortalTab = validTabs.includes(urlTab as PortalTab)
    ? (urlTab as PortalTab)
    : urlTab === null
      ? 'overview'
      : initialTab;

  const [reservations, setReservations] = useState(initialReservations);
  const [walkins, setWalkins] = useState(initialWalkins);
  const [payments, setPayments] = useState(initialPayments);
  const [notifications, setNotifications] = useState(initialNotifications);

  // Proof upload inline drawer
  const [uploadingResId, setUploadingResId] = useState<number | null>(null);
  const [payMethod, setPayMethod] = useState<'gcash' | 'bank_transfer'>('gcash');
  const [payRef, setPayRef] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Change/Cancel request modal
  const [requestTarget, setRequestTarget] = useState<{
    res: Reservation;
    type: 'change_requested' | 'cancellation_requested';
  } | null>(null);
  const [requestNote, setRequestNote] = useState('');

  // Digital QR Check-In Pass Modal
  const [passTarget, setPassTarget] = useState<Reservation | null>(null);

  // Profile editor
  const [fullName, setFullName] = useState(initialProfile.full_name);
  const [phone, setPhone] = useState(initialProfile.phone ?? '');
  const [emergencyContact, setEmergencyContact] = useState(initialProfile.emergency_contact ?? '');
  const [profileSaved, setProfileSaved] = useState(false);

  // Active receipt preview
  const [activeReceipt, setActiveReceipt] = useState<Receipt | null>(null);

  const cottageById = (id: number | null) => cottages.find((c) => c.id === id);
  const sessionById = (id: number) => sessions.find((s) => s.id === id);

  const firstName = (initialProfile.full_name || initialProfile.email || 'Guest').split(' ')[0];
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const pendingPaymentRes = reservations.find((r) => r.status === 'pending_payment') ?? null;
  const nextConfirmedRes =
    reservations.find((r) => r.status === 'confirmed' || r.status === 'checked_in') ?? null;
  const activeWalkins = walkins.filter((w) =>
    ['submitted', 'waiting', 'called', 'verifying', 'awaiting_payment'].includes(w.status)
  );
  const pastWalkins = walkins.filter(
    (w) => !['submitted', 'waiting', 'called', 'verifying', 'awaiting_payment'].includes(w.status)
  );

  const featuredCottages = cottages.filter((c) => c.is_featured);
  const showcaseCottages = (featuredCottages.length >= 3 ? featuredCottages : cottages).slice(0, 3);

  function getStartingPrice(cottageId: number) {
    const regular = cottageRules.filter(
      (r) => r.cottage_id === cottageId && r.season_type === 'regular'
    );
    const pool = regular.length > 0 ? regular : cottageRules.filter((r) => r.cottage_id === cottageId);
    if (pool.length === 0) return 0;
    return Math.min(...pool.map((m) => Number(m.amount)));
  }

  const isTripsSection = ['reservations', 'visits', 'payments'].includes(tab);
  const isAccountSection = ['profile', 'notifications', 'rates'].includes(tab);

  function switchTab(next: PortalTab) {
    router.replace(next === 'overview' ? '/portal' : `/portal?tab=${next}`, { scroll: false });
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/');
    router.refresh();
  }

  async function handleUploadProof(e: React.FormEvent, res: Reservation) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const supabase = createClient();

    let proofUrl = '';
    if (proofFile) {
      const ext = proofFile.name.split('.').pop() || 'png';
      const storagePath = `${initialProfile.id}/${res.booking_ref}-${makeUploadStamp()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('payment-proofs')
        .upload(storagePath, proofFile, { upsert: true });
      if (upErr) {
        setBusy(false);
        setFeedback(`Upload error: ${upErr.message}`);
        return;
      }
      proofUrl = storagePath;
    }

    const txNo = `PAY-${new Date().getFullYear()}-${makeRefSuffix(6)}`;
    const amt = Number(payAmount) || Number(res.deposit_required);

    const { data: newPay, error: payErr } = await supabase
      .from('payments')
      .insert({
        transaction_no: txNo,
        reservation_id: res.id,
        user_id: initialProfile.id,
        amount: amt,
        method: payMethod,
        provider_reference: payRef.trim(),
        proof_url: proofUrl,
        status: 'for_verification',
        notes: 'Uploaded via Guest Portal.',
      })
      .select('*')
      .single();

    if (payErr) {
      setBusy(false);
      setFeedback(payErr.message);
      return;
    }

    await supabase
      .from('reservations')
      .update({ status: 'payment_verification', payment_status: 'for_verification' })
      .eq('id', res.id);

    setReservations((prev) =>
      prev.map((r) =>
        r.id === res.id
          ? { ...r, status: 'payment_verification', payment_status: 'for_verification' }
          : r
      )
    );
    if (newPay) setPayments((prev) => [newPay as Payment, ...prev]);
    setUploadingResId(null);
    setProofFile(null);
    setPayRef('');
    setBusy(false);
    setFeedback(`Proof submitted for ${res.booking_ref}. Awaiting reception verification.`);
  }

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!requestTarget) return;
    setBusy(true);
    const supabase = createClient();
    const updatePayload =
      requestTarget.type === 'change_requested'
        ? { status: 'change_requested', change_request_note: requestNote.trim() }
        : { status: 'cancellation_requested', cancellation_reason: requestNote.trim() };

    const { error } = await supabase
      .from('reservations')
      .update(updatePayload)
      .eq('id', requestTarget.res.id);

    setBusy(false);
    if (error) {
      setFeedback(error.message);
      return;
    }

    setReservations((prev) =>
      prev.map((r) =>
        r.id === requestTarget.res.id ? { ...r, status: requestTarget.type } : r
      )
    );
    setRequestTarget(null);
    setRequestNote('');
    setFeedback('Your request has been logged for staff review.');
  }

  async function handleCancelWalkin(id: number) {
    const supabase = createClient();
    const { error } = await supabase
      .from('walkin_submissions')
      .update({ status: 'cancelled' })
      .eq('id', id);
    if (!error) {
      setWalkins((prev) => prev.map((w) => (w.id === id ? { ...w, status: 'cancelled' } : w)));
    }
  }

  async function markNotificationRead(id: number) {
    const supabase = createClient();
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }

  async function markAllNotificationsRead() {
    const supabase = createClient();
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', initialProfile.id)
      .eq('is_read', false);
    if (!error) {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setProfileSaved(false);
    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        phone: phone.trim(),
        emergency_contact: emergencyContact.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', initialProfile.id);

    setBusy(false);
    if (!error) {
      setProfileSaved(true);
      router.refresh();
    }
  }

  return (
    <div className="space-y-5">
      {/* Contextual 3-segment sub-tabs on Mobile ONLY inside Trips or Account */}
      {isTripsSection && (
        <div className="lg:hidden grid grid-cols-3 gap-1 rounded-2xl border border-stone-line bg-white p-1 shadow-2xs">
          {(
            [
              { id: 'reservations', label: 'Bookings' },
              { id: 'visits', label: 'History' },
              { id: 'payments', label: 'Receipts' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              className={`rounded-xl py-2 text-[12.5px] font-semibold transition cursor-pointer ${
                tab === item.id
                  ? 'bg-teal-deep text-white shadow-xs'
                  : 'text-teal-deep/65 hover:bg-cream'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {isAccountSection && (
        <div className="lg:hidden grid grid-cols-3 gap-1 rounded-2xl border border-stone-line bg-white p-1 shadow-2xs">
          {(
            [
              { id: 'profile', label: 'Profile' },
              {
                id: 'notifications',
                label: unreadCount > 0 ? `Alerts (${unreadCount})` : 'Alerts',
              },
              { id: 'rates', label: 'Rates & Info' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              className={`rounded-xl py-2 text-[12.5px] font-semibold transition cursor-pointer ${
                tab === item.id
                  ? 'bg-teal-deep text-white shadow-xs'
                  : 'text-teal-deep/65 hover:bg-cream'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#B8DDD5] bg-[#E6F3F0] px-4 py-3 text-[13.5px] text-[#14594C]">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs font-semibold uppercase shrink-0 cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 0: RESORT / NATURAL SPRING APP HOME                           */}
      {/* ================================================================= */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* 1. Photo-Backed Natural Spring Hero Card */}
          <div className="relative overflow-hidden rounded-3xl bg-teal-deep text-white shadow-md">
            <Image
              src="/images/spring-pool.jpg"
              alt={settings.resort_name}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 960px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#102420]/94 via-[#16302B]/62 to-[#16302B]/28" />

            <div className="relative z-10 flex min-h-[260px] flex-col justify-between gap-6 p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-3 py-1 text-[11.5px] font-medium text-white/95 backdrop-blur-xs">
                  <Droplets className="h-3.5 w-3.5 text-emerald-300" />
                  {settings.operating_hours_label}
                </span>
                <StatusBadge status={settings.operating_status} className="!py-0.5" />
              </div>

              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-[28px] sm:text-[34px] font-semibold leading-tight">
                    Welcome back, {firstName}
                  </h2>
                  <p className="mt-1.5 max-w-xl text-[13.5px] leading-relaxed text-white/85">
                    {settings.water_condition_note || settings.tagline}
                  </p>
                </div>

                {/* Integrated Context-Aware Action Strip (single clear CTA) */}
                {pendingPaymentRes ? (
                  <div className="flex flex-col gap-3 rounded-2xl border border-amber-300/40 bg-amber-950/55 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <Hourglass className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-amber-200">
                          Deposit Due
                        </p>
                        <p className="font-semibold text-white">
                          {pendingPaymentRes.booking_ref} ·{' '}
                          {formatPHP(Number(pendingPaymentRes.deposit_required))}
                        </p>
                        <p className="text-[12px] text-white/80">
                          {cottageById(pendingPaymentRes.cottage_id)?.name ?? 'Cottage'} ·{' '}
                          {pendingPaymentRes.visit_date}
                          {pendingPaymentRes.hold_expires_at
                            ? ` · Until ${formatManilaTime(pendingPaymentRes.hold_expires_at)}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        switchTab('reservations');
                        setUploadingResId(pendingPaymentRes.id);
                        setPayAmount(String(pendingPaymentRes.deposit_required));
                      }}
                      className="btn-sand w-full sm:w-auto shrink-0 !py-2.5 !px-5 !text-[13px]"
                    >
                      <Upload className="h-4 w-4" /> Upload Proof
                    </button>
                  </div>
                ) : nextConfirmedRes ? (
                  <div className="flex flex-col gap-3 rounded-2xl border border-emerald-300/35 bg-[#102420]/65 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-emerald-300 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-emerald-200">
                          {nextConfirmedRes.status === 'checked_in'
                            ? 'Currently Checked In'
                            : 'Confirmed Stay'}
                        </p>
                        <p className="font-semibold text-white">
                          {cottageById(nextConfirmedRes.cottage_id)?.name ?? 'Cottage'} ·{' '}
                          {nextConfirmedRes.visit_date}
                        </p>
                        <p className="text-[12px] text-white/80">
                          {nextConfirmedRes.booking_ref} ·{' '}
                          {sessionById(nextConfirmedRes.session_id)?.name} ·{' '}
                          {formatGuestCount(nextConfirmedRes.total_guests)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPassTarget(nextConfirmedRes)}
                      className="btn-sand w-full sm:w-auto shrink-0 !py-2.5 !px-5 !text-[13px]"
                    >
                      <QrCode className="h-4 w-4" /> Show QR Pass
                    </button>
                  </div>
                ) : (
                  <Link href="/reserve" className="btn-sand w-full sm:w-auto !py-2.5 !px-6">
                    <span>Book Your Spring Day</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Subtle Missing Phone Nudge */}
          {!initialProfile.phone && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-line bg-cream px-4 py-3 text-[13px] text-teal-deep">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-teal-booking shrink-0" />
                <span>Add your mobile number for faster checkouts.</span>
              </div>
              <button
                type="button"
                onClick={() => switchTab('profile')}
                className="font-semibold text-sand hover:underline cursor-pointer"
              >
                Update →
              </button>
            </div>
          )}

          {/* Active Walk-In Queue Alert Strip (live status updates from reception!) */}
          {activeWalkins.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[20px] font-semibold text-teal-deep">
                  Active Walk-In Queue
                </h3>
                <button
                  type="button"
                  onClick={() => switchTab('reservations')}
                  className="text-[13px] font-semibold text-teal-booking hover:underline cursor-pointer"
                >
                  Manage Queue →
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {activeWalkins.map((w) => (
                  <div
                    key={w.id}
                    className={`rounded-2xl border p-4 sm:p-5 shadow-xs space-y-2 ${
                      w.status === 'called'
                        ? 'border-sand bg-[#FDF1EB]'
                        : 'border-stone-line bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-booking">
                          Queue #{w.queue_number} · {w.reference_no}
                        </p>
                        <p className="mt-0.5 font-display text-[19px] font-semibold text-teal-deep">
                          {w.status === 'called'
                            ? 'Please Proceed to Reception!'
                            : sessionById(w.session_id)?.name ?? 'Walk-In Session'}
                        </p>
                        <p className="text-[12.5px] text-teal-deep/75">
                          {w.visit_date} · {w.arrival_window} · {formatGuestCount(w.total_guests)}
                        </p>
                      </div>
                      <StatusBadge status={w.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. Swipeable Photo Cottage Showcase */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[21px] font-semibold text-teal-deep">
                Springfront Spaces
              </h3>
              <Link
                href="/cottages"
                className="text-[13px] font-semibold text-teal-booking hover:text-sand transition"
              >
                See All ({cottages.length}) →
              </Link>
            </div>

            <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 pb-1 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-3 lg:overflow-visible">
              {showcaseCottages.map((c) => (
                <Link
                  key={c.id}
                  href={`/cottages/${c.slug}`}
                  className="min-w-[258px] sm:min-w-[280px] lg:min-w-0 snap-start group overflow-hidden rounded-2xl border border-stone-line bg-white shadow-xs transition hover:shadow-md"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-teal-deep">
                    <Image
                      src={c.images[0] || '/images/springfront-pavilion.jpg'}
                      alt={c.name}
                      fill
                      sizes="(max-width: 1024px) 280px, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#102420]/80 px-2.5 py-1 text-[11.5px] font-semibold text-white backdrop-blur-xs">
                      From {formatPHP(getStartingPrice(c.id))}
                    </span>
                  </div>
                  <div className="p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-teal-booking">
                      {c.category}
                    </p>
                    <h4 className="mt-0.5 font-display text-[19px] font-semibold leading-snug text-teal-deep group-hover:text-teal-booking transition">
                      {c.name}
                    </h4>
                    <p className="mt-1 text-[12.5px] text-teal-deep/65">
                      Up to {c.max_capacity} guests · {c.zone}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* 3. Non-Redundant Resort Essentials */}
          <div className="grid grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => switchTab('rates')}
              className="group flex flex-col justify-between rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs transition hover:border-teal-booking cursor-pointer"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cream text-teal-booking">
                <FileText className="h-5 w-5" />
              </div>
              <div className="mt-3">
                <p className="font-semibold text-[14.5px] text-teal-deep group-hover:text-teal-booking transition">
                  Rates &amp; Pool Safety
                </p>
                <p className="mt-0.5 text-[12px] text-teal-deep/60">
                  Entrance fees, policies &amp; hours
                </p>
              </div>
            </button>

            <div className="flex flex-col justify-between rounded-2xl border border-stone-line bg-white p-4 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cream text-teal-booking">
                <Phone className="h-5 w-5" />
              </div>
              <div className="mt-3">
                <p className="font-semibold text-[14.5px] text-teal-deep">
                  Reception &amp; Maps
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                  <a
                    href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                    className="font-semibold text-teal-booking hover:underline"
                  >
                    Call Desk
                  </a>
                  {settings.map_url && (
                    <a
                      href={settings.map_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-sand hover:underline"
                    >
                      Maps <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 4. Compact Activity Preview */}
          {reservations.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[20px] font-semibold text-teal-deep">
                  Recent Bookings
                </h3>
                <button
                  type="button"
                  onClick={() => switchTab('reservations')}
                  className="text-[13px] font-semibold text-teal-booking hover:underline cursor-pointer"
                >
                  All Trips ({reservations.length}) →
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {reservations.slice(0, 2).map((res) => {
                  const cottage = cottageById(res.cottage_id);
                  const session = sessionById(res.session_id);
                  return (
                    <div
                      key={res.id}
                      className="flex flex-col justify-between rounded-2xl border border-stone-line bg-white p-5 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-teal-booking">
                            {res.booking_ref}
                          </span>
                          <p className="font-display text-[19px] font-semibold text-teal-deep">
                            {cottage?.name ?? `Cottage #${res.cottage_id}`}
                          </p>
                          <p className="text-[12.5px] text-teal-deep/70">
                            {res.visit_date} · {session?.name} · {formatGuestCount(res.total_guests)}
                          </p>
                        </div>
                        <StatusBadge status={res.status} className="!py-0.5" />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-line/60 pt-3">
                        <strong className="text-[14px] text-teal-deep">
                          {formatPHP(Number(res.total_amount))}
                        </strong>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setPassTarget(res)}
                            className="btn-outline-sand !py-1.5 !px-3.5 !text-[12px]"
                          >
                            <QrCode className="h-3.5 w-3.5" /> QR Pass
                          </button>
                          {res.status === 'pending_payment' && (
                            <button
                              type="button"
                              onClick={() => {
                                switchTab('reservations');
                                setUploadingResId(res.id);
                                setPayAmount(String(res.deposit_required));
                              }}
                              className="btn-sand !py-1.5 !px-3.5 !text-[12px]"
                            >
                              Upload Proof
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-line bg-white px-5 py-4 text-[13.5px] shadow-xs">
              <p className="text-teal-deep/75">
                <strong className="text-teal-deep">{visits.length}</strong> past visit(s) ·{' '}
                <strong className="text-teal-deep">{payments.length}</strong> receipt(s)
              </p>
              <div className="flex items-center gap-4 text-[13px] font-semibold">
                <button
                  type="button"
                  onClick={() => switchTab('visits')}
                  className="text-teal-booking hover:underline cursor-pointer"
                >
                  Trips →
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('rates')}
                  className="text-sand hover:underline cursor-pointer"
                >
                  Rates &amp; Rules
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: RESERVATIONS                                               */}
      {/* ================================================================= */}
      {tab === 'reservations' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[24px] font-semibold text-teal-deep">
              Advance Cottage Reservations
            </h2>
            <Link href="/reserve" className="btn-sand !py-2.5 !px-5 !text-[12.5px]">
              + New Reservation
            </Link>
          </div>

          {reservations.length === 0 ? (
            <div className="rounded-2xl border border-stone-line bg-white p-10 text-center shadow-xs">
              <p className="font-display text-2xl font-semibold text-teal-deep">
                No advance reservations yet.
              </p>
              <p className="mt-1 text-[14px] text-teal-deep/70">
                Reserve a springfront pavilion or poolside cabana with an exclusive hold.
              </p>
              <Link href="/reserve" className="btn-sand mt-5">
                Explore &amp; Reserve a Cottage
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              {reservations.map((res) => {
                const cottage = cottageById(res.cottage_id);
                const session = sessionById(res.session_id);
                const showUpload = uploadingResId === res.id;
                const isActivePass = [
                  'pending_payment',
                  'payment_verification',
                  'confirmed',
                  'checked_in',
                ].includes(res.status);

                return (
                  <div key={res.id} className="rounded-2xl border border-stone-line bg-white p-5 sm:p-6 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-line/70 pb-4">
                      <div>
                        <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-teal-booking">
                          {res.booking_ref}
                        </span>
                        <h3 className="font-display text-[22px] sm:text-[24px] font-semibold text-teal-deep">
                          {cottage?.name ?? `Cottage #${res.cottage_id}`} ({cottage?.code})
                        </h3>
                        <p className="text-[13.5px] text-teal-deep/75">
                          {res.visit_date} · {session?.name} · {formatGuestCount(res.total_guests)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <StatusBadge status={res.status} />
                        <StatusBadge status={res.payment_status} />
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-12 items-center">
                      <div className="md:col-span-3 flex justify-center">
                        <div className="rounded-xl border border-stone-line p-2.5 bg-canvas/40">
                          <QRCodeSVG value={`tampisaw:reservation:${res.qr_token}`} size={108} />
                        </div>
                      </div>

                      <div className="md:col-span-5 space-y-1.5 text-[13.5px]">
                        <p>
                          <strong>Admission:</strong> {formatPHP(Number(res.admission_subtotal))} ·{' '}
                          <strong>Cottage:</strong> {formatPHP(Number(res.cottage_subtotal))}
                        </p>
                        <p>
                          <strong>Total:</strong> {formatPHP(Number(res.total_amount))} |{' '}
                          <strong>Paid:</strong> {formatPHP(Number(res.amount_paid))} |{' '}
                          <strong>Balance:</strong> {formatPHP(Number(res.balance_due))}
                        </p>
                        {res.status === 'pending_payment' && res.hold_expires_at && (
                          <p className="text-[12.5px] text-[#7D5211]">
                            Hold expires at: {formatManilaTime(res.hold_expires_at)}
                          </p>
                        )}
                      </div>

                      <div className="md:col-span-4 flex flex-wrap gap-2 md:justify-end">
                        {isActivePass && (
                          <button
                            type="button"
                            onClick={() => setPassTarget(res)}
                            className="btn-teal !px-3.5 !py-2 !text-[12px]"
                          >
                            <QrCode className="h-3.5 w-3.5" /> Show QR Pass
                          </button>
                        )}
                        {res.status === 'pending_payment' && (
                          <button
                            type="button"
                            onClick={() => {
                              setUploadingResId(showUpload ? null : res.id);
                              setPayAmount(String(res.deposit_required));
                            }}
                            className="btn-sand !px-4 !py-2 !text-[12px]"
                          >
                            <Upload className="h-3.5 w-3.5" /> Upload Proof
                          </button>
                        )}
                        {['pending_payment', 'payment_verification', 'confirmed'].includes(res.status) && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setRequestTarget({ res, type: 'change_requested' })
                              }
                              className="btn-outline-sand !px-3.5 !py-2 !text-[11.5px]"
                            >
                              Request Change
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRequestTarget({ res, type: 'cancellation_requested' })
                              }
                              className="inline-flex items-center gap-1 rounded-full border border-[#E8BEBE] px-3.5 py-2 text-[12px] font-semibold text-[#8B2C2C] hover:bg-[#FBEAEA] cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {showUpload && (
                      <form
                        onSubmit={(e) => handleUploadProof(e, res)}
                        className="mt-5 rounded-xl border border-stone-line bg-cream/70 p-4 sm:p-5 space-y-4"
                      >
                        <p className="text-[13px] font-semibold text-teal-deep">
                          Upload Deposit Proof ({formatPHP(Number(res.deposit_required))} required)
                        </p>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <select
                            value={payMethod}
                            onChange={(e) => setPayMethod(e.target.value as 'gcash' | 'bank_transfer')}
                            className="input-editorial"
                          >
                            <option value="gcash">GCash ({settings.payment_instructions?.gcash?.account_number})</option>
                            <option value="bank_transfer">Bank Transfer ({settings.payment_instructions?.bank_transfer?.bank_name})</option>
                          </select>
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                            className="input-editorial"
                            placeholder="Amount"
                          />
                          <input
                            required
                            value={payRef}
                            onChange={(e) => setPayRef(e.target.value)}
                            className="input-editorial"
                            placeholder="Transaction Reference No."
                          />
                        </div>
                        <input
                          type="file"
                          required
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                          className="input-editorial"
                        />
                        <button type="submit" disabled={busy} className="btn-sand w-full sm:w-auto !py-2.5 !px-5 !text-[12.5px]">
                          {busy ? 'Uploading...' : 'Submit for Staff Verification'}
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {activeWalkins.length > 0 && (
            <div className="space-y-4 border-t border-stone-line pt-6">
              <h3 className="font-display text-[22px] font-semibold text-teal-deep">
                Active Walk-In Queue Passes ({activeWalkins.length})
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {activeWalkins.map((w) => (
                  <div
                    key={w.id}
                    className={`rounded-2xl border p-5 shadow-xs space-y-3 ${
                      w.status === 'called'
                        ? 'border-sand bg-[#FDF1EB]'
                        : 'border-stone-line bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-teal-booking">
                          Queue #{w.queue_number} · {w.reference_no}
                        </span>
                        <p className="mt-0.5 text-[14px] font-semibold text-teal-deep">
                          {w.status === 'called'
                            ? 'Called — Please proceed to Reception Desk'
                            : `${w.visit_date} · ${w.arrival_window}`}
                        </p>
                      </div>
                      <StatusBadge status={w.status} />
                    </div>
                    <div className="flex items-center justify-between text-[13px] text-teal-deep/80">
                      <span>
                        {formatGuestCount(w.total_guests)} · {sessionById(w.session_id)?.name}
                      </span>
                      <strong>{formatPHP(Number(w.estimated_total))}</strong>
                    </div>
                    {['submitted', 'waiting'].includes(w.status) && (
                      <button
                        type="button"
                        onClick={() => handleCancelWalkin(w.id)}
                        className="text-[12px] font-semibold text-[#8B2C2C] hover:underline cursor-pointer"
                      >
                        Cancel Queue Pass
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {/* ================================================================= */}
      {tab === 'visits' && (
        <div className="space-y-8">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-[24px] font-semibold text-teal-deep">
                Past &amp; Completed Visits
              </h2>
              <Link href="/reserve" className="btn-outline-sand !py-2 !px-5 !text-[12.5px]">
                Book Another Session
              </Link>
            </div>

            {visits.length === 0 ? (
              <div className="rounded-2xl border border-stone-line bg-white p-10 text-center shadow-xs">
                <p className="font-display text-2xl font-semibold text-teal-deep">
                  No completed visits yet.
                </p>
                <p className="mt-1 text-[14px] text-teal-deep/70">
                  Once you check in for a session, your visit summary and quick rebook options will
                  appear here.
                </p>
                <Link href="/reserve" className="btn-sand mt-5">
                  Reserve Your First Visit
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {visits.map((v) => {
                  const cottage = cottageById(v.cottage_id);
                  const session = sessionById(v.session_id);
                  const rebookHref = `/reserve?${v.cottage_id ? `cottage=${v.cottage_id}&` : ''}session=${v.session_id}`;

                  return (
                    <div
                      key={v.id}
                      className="flex flex-col justify-between rounded-2xl border border-stone-line bg-white p-5 sm:p-6 shadow-xs space-y-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-teal-booking">
                              {v.visit_ref}
                            </span>
                            <h3 className="mt-0.5 font-display text-[21px] font-semibold text-teal-deep">
                              {cottage ? `${cottage.name} (${cottage.code})` : 'General Admission'}
                            </h3>
                          </div>
                          <StatusBadge status={v.status} />
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl bg-canvas/70 p-3 text-[13px] text-teal-deep/85">
                          <div>
                            <span className="block text-[11px] text-teal-deep/55">Visit Date</span>
                            <strong>{v.visit_date}</strong>
                          </div>
                          <div>
                            <span className="block text-[11px] text-teal-deep/55">Session</span>
                            <strong>{session?.name ?? 'Session'}</strong>
                          </div>
                          <div>
                            <span className="block text-[11px] text-teal-deep/55">Guests</span>
                            <strong>{formatGuestCount(v.total_guests)}</strong>
                          </div>
                          <div>
                            <span className="block text-[11px] text-teal-deep/55">Total Paid</span>
                            <strong className="text-teal-booking">
                              {formatPHP(Number(v.final_total))}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-end border-t border-stone-line/60 pt-3">
                        <Link href={rebookHref} className="btn-sand !py-2 !px-4 !text-[12px]">
                          <RotateCcw className="h-3.5 w-3.5" /> Book Again
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {pastWalkins.length > 0 && (
            <div className="space-y-4 border-t border-stone-line pt-6">
              <h3 className="font-display text-[20px] font-semibold text-teal-deep">
                Past Walk-In Queue Passes ({pastWalkins.length})
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {pastWalkins.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-teal-booking">
                          Queue #{w.queue_number} · {w.reference_no}
                        </span>
                        <p className="mt-0.5 text-[14px] font-medium text-teal-deep">
                          {w.visit_date} · {w.arrival_window}
                        </p>
                      </div>
                      <StatusBadge status={w.status} />
                    </div>
                    <div className="flex items-center justify-between text-[13px] text-teal-deep/80">
                      <span>
                        {formatGuestCount(w.total_guests)} · {sessionById(w.session_id)?.name}
                      </span>
                      <strong>{formatPHP(Number(w.estimated_total))}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: PAYMENTS & RECEIPTS (CARDS ON MOBILE, TABLE ON DESKTOP)    */}
      {/* ================================================================= */}
      {tab === 'payments' && (
        <div className="space-y-6">
          <h2 className="font-display text-[24px] font-semibold text-teal-deep">
            Payment Records &amp; System Acknowledgements
          </h2>

          {/* Mobile Stacked Payment Cards */}
          <div className="md:hidden space-y-3">
            {payments.length === 0 ? (
              <div className="rounded-2xl border border-stone-line bg-white p-8 text-center text-teal-deep/65 shadow-xs">
                No payment records found yet.
              </div>
            ) : (
              payments.map((p) => {
                const rec = receipts.find((r) => r.payment_id === p.id);
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-teal-deep">{p.transaction_no}</p>
                        <p className="text-[12px] text-teal-deep/60">
                          {formatManilaDateTime(p.created_at)}
                        </p>
                      </div>
                      <StatusBadge status={p.status} />
                    </div>
                    <div className="flex items-center justify-between border-t border-stone-line/60 pt-3 text-[13.5px]">
                      <span className="uppercase text-teal-deep/75 text-[12px]">
                        {p.method.replace('_', ' ')}
                        {p.provider_reference ? ` · ${p.provider_reference}` : ''}
                      </span>
                      <strong className="font-display text-[19px] text-teal-deep">
                        {formatPHP(Number(p.amount))}
                      </strong>
                    </div>
                    {rec ? (
                      <button
                        type="button"
                        onClick={() => setActiveReceipt(rec)}
                        className="btn-outline-sand w-full !py-2 !text-[12px]"
                      >
                        <Printer className="h-3.5 w-3.5" /> View Receipt ({rec.receipt_no})
                      </button>
                    ) : (
                      <p className="text-[12px] text-teal-deep/50">Receipt pending verification</p>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-stone-line bg-white shadow-xs">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="bg-teal-deep text-white text-[11.5px] font-semibold uppercase tracking-[0.06em]">
                  <th className="p-3.5">Transaction No.</th>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Method &amp; Ref</th>
                  <th className="p-3.5">Amount</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Acknowledgement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-line/70 text-[13.5px]">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-teal-deep/65">
                      No payment records found yet.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => {
                    const rec = receipts.find((r) => r.payment_id === p.id);
                    return (
                      <tr key={p.id} className="hover:bg-cream/40">
                        <td className="p-3.5 font-semibold">{p.transaction_no}</td>
                        <td className="p-3.5">{formatManilaDateTime(p.created_at)}</td>
                        <td className="p-3.5 uppercase">
                          {p.method.replace('_', ' ')}
                          {p.provider_reference ? ` · ${p.provider_reference}` : ''}
                        </td>
                        <td className="p-3.5 font-semibold">{formatPHP(Number(p.amount))}</td>
                        <td className="p-3.5">
                          <StatusBadge status={p.status} />
                        </td>
                        <td className="p-3.5">
                          {rec ? (
                            <button
                              type="button"
                              onClick={() => setActiveReceipt(rec)}
                              className="inline-flex items-center gap-1 text-[12px] font-semibold text-teal-booking hover:underline cursor-pointer"
                            >
                              <Printer className="h-3.5 w-3.5" /> {rec.receipt_no}
                            </button>
                          ) : (
                            <span className="text-[12px] text-teal-deep/50">Pending verification</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {activeReceipt && (
            <div className="rounded-2xl border border-teal-deep bg-white p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-line pb-4">
                <div>
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-teal-booking">
                    System Payment Acknowledgement (Non-BIR Reference)
                  </p>
                  <h3 className="mt-1 font-display text-[26px] sm:text-[28px] font-semibold text-teal-deep">
                    {activeReceipt.receipt_no}
                  </h3>
                  <p className="text-[13px] text-teal-deep/65">
                    {settings.resort_name} · Issued{' '}
                    {formatManilaDateTime(activeReceipt.issued_at)}
                  </p>
                </div>
                <div className="no-print flex gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="btn-sand !py-2 !px-4 !text-[12px]"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveReceipt(null)}
                    className="btn-outline-sand !py-2 !px-4 !text-[12px]"
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl bg-canvas/55 p-5 text-[13.5px]">
                {Object.entries(activeReceipt.snapshot ?? {}).map(([key, value]) => {
                  if (value === null || value === undefined || typeof value === 'object') {
                    return null;
                  }
                  const label = key.replaceAll('_', ' ');
                  const display = /(method)/i.test(key)
                    ? formatPaymentMethod(String(value))
                    : typeof value === 'number' &&
                        /(amount|total|balance|paid|subtotal|fee)/i.test(key)
                      ? formatPHP(value)
                      : String(value);
                  return (
                    <div key={key} className="flex flex-col">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-teal-deep/55">
                        {label}
                      </span>
                      <span className="font-semibold text-teal-deep">{display}</span>
                    </div>
                  );
                })}
              </div>

              <p className="text-[12px] text-teal-deep/55">
                This acknowledgement confirms receipt of payment recorded in the resort system. It is
                not an official BIR tax invoice.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: NOTIFICATIONS                                              */}
      {/* ================================================================= */}
      {tab === 'notifications' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[24px] font-semibold text-teal-deep">
              Notifications &amp; Booking Updates
            </h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="btn-outline-sand !py-2 !px-4 !text-[12px]"
              >
                <CheckCheck className="h-4 w-4" /> Mark All as Read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="rounded-2xl border border-stone-line bg-white p-8 text-center text-teal-deep/65 shadow-xs">
              No notifications yet.
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between rounded-2xl border p-5 ${
                    n.is_read ? 'border-stone-line bg-white' : 'border-sand bg-cream'
                  }`}
                >
                  <div>
                    <h3 className="font-semibold text-teal-deep">{n.title}</h3>
                    <p className="mt-1 text-[13.5px] text-teal-deep/80">{n.message}</p>
                    <p className="mt-1 text-[11.5px] text-teal-deep/55">
                      {formatManilaDateTime(n.created_at)}
                    </p>
                  </div>
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="self-start text-[12px] font-semibold text-teal-booking hover:underline shrink-0 cursor-pointer"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: IN-APP RATES, SAFETY & RECEPTION CONTACT                   */}
      {/* ================================================================= */}
      {tab === 'rates' && (
        <div className="space-y-6">
          <RatesAndPoliciesTabs
            settings={settings}
            categories={categories}
            sessions={sessions}
            admissionRules={admissionRules}
            cottages={cottages}
            cottageRules={cottageRules}
            embedded
          />

          <div className="rounded-2xl border border-stone-line bg-white p-6 shadow-xs">
            <h3 className="font-display text-[22px] font-semibold text-teal-deep">
              Reception Contact &amp; Directions
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-[14px]">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream text-teal-booking">
                  <MapPin className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium text-teal-deep">{settings.address}</p>
                  {settings.map_url && (
                    <a
                      href={settings.map_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[12.5px] font-semibold text-sand hover:underline"
                    >
                      Open in Maps <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
              <div className="space-y-2.5">
                <a
                  href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                  className="flex items-center gap-2.5 text-teal-deep hover:text-teal-booking"
                >
                  <Phone className="h-4 w-4 text-teal-booking" />
                  <span>{settings.phone}</span>
                </a>
                <a
                  href={`mailto:${settings.email}`}
                  className="flex items-center gap-2.5 text-teal-deep hover:text-teal-booking"
                >
                  <Mail className="h-4 w-4 text-teal-booking" />
                  <span>{settings.email}</span>
                </a>
                <p className="flex items-center gap-2.5 text-teal-deep/75">
                  <Clock className="h-4 w-4 text-teal-booking" />
                  <span>{settings.operating_hours_label}</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 6: PROFILE & SIGN OUT                                         */}
      {/* ================================================================= */}
      {tab === 'profile' && (
        <div className="max-w-xl space-y-5">
          <form onSubmit={handleSaveProfile} className="rounded-2xl border border-stone-line bg-white p-6 sm:p-8 shadow-xs space-y-4">
            <h2 className="font-display text-[24px] font-semibold text-teal-deep">
              My Profile Details
            </h2>
            <p className="text-[13px] text-teal-deep/65">
              Account Role: <strong className="uppercase">{initialProfile.role}</strong> · Email:{' '}
              <strong>{initialProfile.email}</strong>
            </p>

            <div>
              <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                Full Name
              </label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-editorial"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                Mobile Number
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-editorial"
                placeholder="+63 9XX XXX XXXX"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                Emergency Contact (Optional)
              </label>
              <input
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="input-editorial"
                placeholder="Name & mobile number"
              />
            </div>

            {profileSaved && (
              <p className="inline-flex items-center gap-1.5 text-[13px] text-[#14594C] font-medium">
                <CheckCircle2 className="h-4 w-4" /> Profile updated successfully.
              </p>
            )}

            <button type="submit" disabled={busy} className="btn-sand w-full sm:w-auto">
              {busy ? 'Saving...' : 'Save Contact Details'}
            </button>
          </form>

          <div className="flex items-center justify-between rounded-2xl border border-stone-line bg-white p-5 shadow-xs">
            <div>
              <p className="font-semibold text-teal-deep">Session &amp; Sign Out</p>
              <p className="text-[12.5px] text-teal-deep/65">Sign out from this device.</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 rounded-full border border-[#E8BEBE] px-4 py-2 text-[12.5px] font-semibold text-[#8B2C2C] hover:bg-[#FBEAEA] cursor-pointer"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      )}

      {/* 1-Click Digital Check-In QR Pass Modal */}
      {passTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-stone-line bg-white p-6 sm:p-7 shadow-xl space-y-5">
            <div className="flex items-start justify-between border-b border-stone-line pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-booking">
                  {settings.resort_name}
                </p>
                <h3 className="mt-0.5 font-display text-[26px] font-semibold text-teal-deep">
                  {passTarget.booking_ref}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPassTarget(null)}
                aria-label="Close pass"
                className="no-print rounded-full p-1.5 text-teal-deep/60 hover:bg-canvas cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3 rounded-2xl border border-stone-line bg-canvas/50 p-6">
              <StatusBadge status={passTarget.status} />
              <div className="rounded-xl border border-stone-line bg-white p-3.5 shadow-2xs">
                <QRCodeSVG value={`tampisaw:reservation:${passTarget.qr_token}`} size={180} />
              </div>
              <p className="text-[11.5px] text-center text-teal-deep/60">
                Present this QR pass at reception. Encodes an opaque verification token only.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div>
                <span className="block text-[11px] text-teal-deep/55">Guest</span>
                <strong>{passTarget.guest_name}</strong>
              </div>
              <div>
                <span className="block text-[11px] text-teal-deep/55">Group Size</span>
                <strong>{formatGuestCount(passTarget.total_guests)}</strong>
              </div>
              <div>
                <span className="block text-[11px] text-teal-deep/55">Cottage</span>
                <strong>
                  {cottageById(passTarget.cottage_id)?.name ?? 'Cottage'} (
                  {cottageById(passTarget.cottage_id)?.code})
                </strong>
              </div>
              <div>
                <span className="block text-[11px] text-teal-deep/55">Date &amp; Session</span>
                <strong>
                  {passTarget.visit_date} · {sessionById(passTarget.session_id)?.name}
                </strong>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2.5 border-t border-stone-line pt-4">
              <button
                type="button"
                onClick={() => setPassTarget(null)}
                className="btn-outline-sand !py-2 !px-5 !text-[12.5px]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-sand !py-2 !px-5 !text-[12.5px]"
              >
                <Printer className="h-4 w-4" /> Print Pass
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change / Cancellation Request Modal */}
      {requestTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitRequest}
            className="w-full max-w-lg rounded-2xl border border-stone-line bg-white p-6 sm:p-7 shadow-xl space-y-4"
          >
            <h3 className="font-display text-[22px] font-semibold text-teal-deep">
              {requestTarget.type === 'change_requested'
                ? 'Request Reservation Change'
                : 'Request Cancellation'}
            </h3>
            <p className="rounded-xl border border-stone-line bg-canvas/50 p-3.5 text-[13px] text-teal-deep/75">
              <strong>Applicable Policy:</strong>{' '}
              {requestTarget.type === 'change_requested'
                ? settings.policy_rescheduling
                : settings.policy_cancellation}
            </p>
            <div>
              <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                {requestTarget.type === 'change_requested'
                  ? 'Describe requested date, session, guest count, or cottage change *'
                  : 'Reason for cancellation *'}
              </label>
              <textarea
                required
                rows={3}
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                className="input-editorial"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRequestTarget(null)}
                className="btn-outline-sand !py-2 !px-5 !text-[12.5px]"
              >
                Close
              </button>
              <button type="submit" disabled={busy} className="btn-sand !py-2 !px-5 !text-[12.5px]">
                {busy ? 'Submitting...' : 'Submit Request for Staff Review'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
