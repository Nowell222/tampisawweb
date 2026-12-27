'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Droplets,
  ExternalLink,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  UserPlus,
  Wallet,
  XCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  calculateResortPricing,
  formatGuestBreakdown,
  formatGuestCount,
  formatManilaDateTime,
  formatManilaTime,
  formatPaymentMethod,
  formatPHP,
  formatTime12h,
  getTodayManilaISO,
} from '@/lib/pricing';
import { StatusBadge } from '@/components/StatusBadge';

function makeRefSuffix(digits: number): string {
  return Date.now().toString().slice(-digits);
}
import {
  PortalAppShell,
  type PortalBottomNavItem,
  type PortalOperationsLink,
  type PortalSidebarItem,
} from '@/components/PortalAppShell';
import type {
  AdmissionRateRule,
  CashierShift,
  Cottage,
  CottageRateRule,
  GuestCategory,
  Payment,
  PaymentMethod,
  Profile,
  Receipt,
  Reservation,
  ResortSettings,
  SpecialDate,
  TimeSession,
  Visit,
  WalkinSubmission,
} from '@/types/resort';

interface StaffPortalClientProps {
  settings: ResortSettings;
  staffProfile: Profile;
  categories: GuestCategory[];
  sessions: TimeSession[];
  specialDates: SpecialDate[];
  admissionRules: AdmissionRateRule[];
  cottages: Cottage[];
  cottageRules: CottageRateRule[];
  walkins: WalkinSubmission[];
  reservations: Reservation[];
  visits: Visit[];
  payments: Payment[];
  receipts: Receipt[];
  activeShift: CashierShift | null;
  initialTab?: StaffTab;
}

export type StaffTab = 'overview' | 'queue' | 'reservations' | 'occupancy' | 'cashier';

const STAFF_TAB_META: Record<StaffTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Operations Dashboard',
    subtitle: 'Live spring capacity, urgent desk queues, and shift status',
  },
  queue: {
    title: 'Walk-In Queue',
    subtitle: 'Call waiting guests, verify headcount, and settle counter admission',
  },
  reservations: {
    title: 'Reservations & Proofs',
    subtitle: 'Verify deposit proofs, check in confirmed guests, and handle requests',
  },
  occupancy: {
    title: 'Admitted & Cottages',
    subtitle: 'Check out departing groups and manage cottage cleaning turnover',
  },
  cashier: {
    title: 'Cashier & Receipts',
    subtitle: 'Open or reconcile your shift and reprint payment acknowledgements',
  },
};

export function StaffPortalClient({
  settings,
  staffProfile,
  categories,
  sessions,
  specialDates,
  admissionRules,
  cottages: initialCottages,
  cottageRules,
  walkins: initialWalkins,
  reservations: initialReservations,
  visits: initialVisits,
  payments: initialPayments,
  receipts: initialReceipts,
  activeShift: initialShift,
  initialTab = 'overview',
}: StaffPortalClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<StaffTab>(initialTab);

  function selectTab(next: string) {
    const valid: StaffTab[] = ['overview', 'queue', 'reservations', 'occupancy', 'cashier'];
    const target: StaffTab = valid.includes(next as StaffTab) ? (next as StaffTab) : 'overview';
    setTab(target);
    if (typeof window !== 'undefined') {
      const nextUrl = target === 'overview' ? '/staff' : `/staff?tab=${target}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }
  const [searchQuery, setSearchQuery] = useState('');
  const [walkins, setWalkins] = useState(initialWalkins);
  const [reservations, setReservations] = useState(initialReservations);
  const [visits, setVisits] = useState(initialVisits);
  const [cottages, setCottages] = useState(initialCottages);
  const [payments, setPayments] = useState(initialPayments);
  const [receipts, setReceipts] = useState(initialReceipts);
  const [activeShift, setActiveShift] = useState<CashierShift | null>(initialShift);

  const [busy, setBusy] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Walk-In Verification & Admission Modal
  const [verifyTarget, setVerifyTarget] = useState<WalkinSubmission | null>(null);
  const [verifyCounts, setVerifyCounts] = useState<Record<string, number>>({});
  const [verifySessionId, setVerifySessionId] = useState<number>(sessions[0]?.id ?? 1);
  const [verifyCottageId, setVerifyCottageId] = useState<number | null>(null);
  const [verifyCorrectionNote, setVerifyCorrectionNote] = useState('');
  const [verifyPayMethod, setVerifyPayMethod] = useState<PaymentMethod>('cash');
  const [verifyPayRef, setVerifyPayRef] = useState('');
  const [verifyDiscount, setVerifyDiscount] = useState(0);

  // Manual Walk-In Fallback Modal (Sec. 5.6)
  const [manualOpen, setManualOpen] = useState(false);
  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mSessionId, setMSessionId] = useState<number>(sessions[0]?.id ?? 1);
  const [mCottageId, setMCottageId] = useState<number | null>(null);
  const [mCounts, setMCounts] = useState<Record<string, number>>({ adult: 2 });

  // Reservation Check-In & Balance Settlement Modal
  const [checkinTarget, setCheckinTarget] = useState<Reservation | null>(null);
  const [checkinPayMethod, setCheckinPayMethod] = useState<PaymentMethod>('cash');
  const [checkinPayRef, setCheckinPayRef] = useState('');

  // Checkout Modal
  const [checkoutTarget, setCheckoutTarget] = useState<Visit | null>(null);
  const [overtimeFee, setOvertimeFee] = useState('0');
  const [checkoutNotes, setCheckoutNotes] = useState('');

  // Receipt Preview Modal
  const [printReceipt, setPrintReceipt] = useState<Receipt | null>(null);

  // Shift opening/closing inputs
  const [openingCash, setOpeningCash] = useState('2000');
  const [closingCash, setClosingCash] = useState('');
  const [shiftNotes, setShiftNotes] = useState('');

  // Proof viewer URL cache
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);

  const today = getTodayManilaISO();
  const cottageById = (id: number | null) => cottages.find((c) => c.id === id);
  const sessionById = (id: number) => sessions.find((s) => s.id === id);

  // Live Occupancy KPIs (Strictly from active admitted visits — Acceptance Test #14!)
  const activeVisits = visits.filter((v) => v.status === 'admitted');
  const occupiedCottageIds = new Set(
    activeVisits.map((v) => v.cottage_id).filter((id): id is number => id !== null)
  );
  const currentAdmittedGuests = activeVisits.reduce((sum, v) => sum + Number(v.total_guests), 0);
  const expectedConfirmedGuestsToday = reservations
    .filter((r) => r.visit_date === today && r.status === 'confirmed')
    .reduce((sum, r) => sum + Number(r.total_guests), 0);
  const queueWaitingCount = walkins.filter((w) =>
    ['submitted', 'waiting', 'called', 'verifying', 'awaiting_payment'].includes(w.status)
  ).length;
  const pendingProofsCount = payments.filter((p) => p.status === 'for_verification').length;
  const availableCottagesCount = cottages.filter(
    (c) => c.status === 'available' && !occupiedCottageIds.has(c.id)
  ).length;
  const poolCapPct = Math.min(100, Math.round((currentAdmittedGuests / settings.max_pool_capacity) * 100));

  async function logAudit(
    action: string,
    entityType: string,
    entityId: string | number,
    oldValues: Record<string, unknown> | null,
    newValues: Record<string, unknown> | null,
    reason = ''
  ) {
    const supabase = createClient();
    await supabase.from('audit_logs').insert({
      actor_id: staffProfile.id,
      actor_email: staffProfile.email ?? '',
      actor_role: staffProfile.role,
      action,
      entity_type: entityType,
      entity_id: String(entityId),
      old_values: oldValues,
      new_values: newValues,
      reason,
    });
  }

  function openVerifyDrawer(w: WalkinSubmission) {
    setVerifyTarget(w);
    setVerifyCounts({ ...(w.guest_breakdown ?? { adult: w.total_guests }) });
    setVerifySessionId(w.session_id);
    setVerifyCottageId(w.preferred_cottage_id);
    setVerifyCorrectionNote(w.correction_notes || '');
    setVerifyPayMethod('cash');
    setVerifyPayRef('');
    setVerifyDiscount(0);
  }

  const verifyPricing = useMemo(() => {
    if (!verifyTarget) return null;
    return calculateResortPricing({
      visitDate: verifyTarget.visit_date,
      sessionId: verifySessionId,
      guestBreakdown: verifyCounts,
      cottageId: verifyCottageId,
      categories,
      sessions,
      specialDates,
      admissionRules,
      cottages,
      cottageRules,
      manualDiscount: verifyDiscount,
    });
  }, [
    verifyTarget,
    verifySessionId,
    verifyCounts,
    verifyCottageId,
    verifyDiscount,
    categories,
    sessions,
    specialDates,
    admissionRules,
    cottages,
    cottageRules,
  ]);

  const manualPricing = useMemo(
    () =>
      calculateResortPricing({
        visitDate: today,
        sessionId: mSessionId,
        guestBreakdown: mCounts,
        cottageId: mCottageId,
        categories,
        sessions,
        specialDates,
        admissionRules,
        cottages,
        cottageRules,
      }),
    [
      today,
      mSessionId,
      mCounts,
      mCottageId,
      categories,
      sessions,
      specialDates,
      admissionRules,
      cottages,
      cottageRules,
    ]
  );

  async function handleCallQueue(w: WalkinSubmission) {
    const supabase = createClient();
    const { error } = await supabase
      .from('walkin_submissions')
      .update({ status: 'called', updated_at: new Date().toISOString() })
      .eq('id', w.id);
    if (!error) {
      setWalkins((prev) => prev.map((x) => (x.id === w.id ? { ...x, status: 'called' } : x)));
      if (w.user_id) {
        await supabase.from('notifications').insert({
          user_id: w.user_id,
          title: `Queue #${w.queue_number} Called to Reception`,
          message: `Please approach the Reception & Cashier Desk with reference ${w.reference_no}.`,
          type: 'info',
          related_ref: w.reference_no,
        });
      }
      setBannerMsg({ type: 'ok', text: `Called Queue #${w.queue_number} (${w.reference_no}) to reception desk.` });
    }
  }

  async function handleCompleteWalkinAdmission(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyTarget || !verifyPricing) return;

    if (currentAdmittedGuests + verifyPricing.capacityHeadcount > settings.max_pool_capacity) {
      if (!verifyCorrectionNote.trim()) {
        setBannerMsg({
          type: 'err',
          text: 'Pool capacity limit reached! Provide a manager-authorized override reason in the correction notes to proceed.',
        });
        return;
      }
    }

    if (verifyCottageId) {
      const assignedCottage = cottageById(verifyCottageId);
      if (
        assignedCottage &&
        assignedCottage.strict_capacity &&
        verifyPricing.capacityHeadcount > assignedCottage.max_capacity &&
        !verifyCorrectionNote.trim()
      ) {
        setBannerMsg({
          type: 'err',
          text: `${assignedCottage.name} max capacity is ${assignedCottage.max_capacity} guests. Pick a larger cottage or enter an authorized override reason in the notes.`,
        });
        return;
      }
      if (assignedCottage && occupiedCottageIds.has(assignedCottage.id)) {
        setBannerMsg({
          type: 'err',
          text: `${assignedCottage.name} (${assignedCottage.code}) is currently occupied. Please select another cottage.`,
        });
        return;
      }
    }

    setBusy(true);
    setBannerMsg(null);
    const supabase = createClient();

    const stamp = makeRefSuffix(6);
    const visitRef = `V-${today.replaceAll('-', '')}-${stamp.slice(-4)}`;
    const txNo = `PAY-${new Date().getFullYear()}-${stamp}`;
    const recNo = `ACK-${new Date().getFullYear()}-${stamp}`;

    // 1. Update walk-in submission with verified counts & correction notes
    await supabase
      .from('walkin_submissions')
      .update({
        guest_breakdown: verifyCounts,
        total_guests: verifyPricing.totalGuests,
        session_id: verifySessionId,
        preferred_cottage_id: verifyCottageId,
        correction_notes: verifyCorrectionNote.trim(),
        status: 'admitted',
        updated_at: new Date().toISOString(),
      })
      .eq('id', verifyTarget.id);

    // 2. Create active admitted visit (source of truth for live occupancy!)
    const { data: visitRow, error: visitErr } = await supabase
      .from('visits')
      .insert({
        visit_ref: visitRef,
        walkin_submission_id: verifyTarget.id,
        user_id: verifyTarget.user_id,
        guest_name: verifyTarget.representative_name,
        phone: verifyTarget.phone,
        visit_date: verifyTarget.visit_date,
        session_id: verifySessionId,
        cottage_id: verifyCottageId,
        guest_breakdown: verifyCounts,
        total_guests: verifyPricing.totalGuests,
        rate_snapshot: {
          seasonLabel: verifyPricing.seasonLabel,
          admissionLines: verifyPricing.admissionLines,
          cottageLine: verifyPricing.cottageLine,
        },
        admission_subtotal: verifyPricing.admissionSubtotal,
        cottage_subtotal: verifyPricing.cottageSubtotal,
        discount_amount: verifyPricing.discountAmount,
        final_total: verifyPricing.totalAmount,
        amount_paid: verifyPricing.totalAmount,
        balance_due: 0,
        payment_status: 'paid',
        status: 'admitted',
        checked_in_by: staffProfile.id,
        notes: verifyCorrectionNote.trim(),
      })
      .select('*')
      .single();

    if (visitErr || !visitRow) {
      setBusy(false);
      setBannerMsg({ type: 'err', text: visitErr?.message || 'Failed to record admission.' });
      return;
    }

    // 2b. Lock assigned walk-in cottage slot in cottage_allocations to prevent double-booking!
    if (verifyCottageId) {
      const sess = sessionById(verifySessionId);
      if (sess) {
        const startAt = new Date(`${verifyTarget.visit_date}T${sess.start_time}+08:00`);
        const endAt = new Date(`${verifyTarget.visit_date}T${sess.end_time}+08:00`);
        endAt.setMinutes(endAt.getMinutes() + Number(settings.turnover_buffer_minutes || 0));
        const slotRange = `[${startAt.toISOString()},${endAt.toISOString()})`;
        const { error: allocErr } = await supabase.from('cottage_allocations').insert({
          cottage_id: verifyCottageId,
          visit_id: visitRow.id,
          allocation_type: 'walkin',
          status: 'active',
          slot_range: slotRange,
        });
        if (allocErr) {
          setBannerMsg({
            type: 'err',
            text: `Admitted guest, but cottage slot lock returned: ${allocErr.message}`,
          });
        }
      }
    }

    // 2c. Notify guest account if linked
    if (verifyTarget.user_id) {
      await supabase.from('notifications').insert({
        user_id: verifyTarget.user_id,
        title: `Walk-In Admitted (${verifyTarget.reference_no})`,
        message: `Welcome to ${settings.resort_name}! Your group (${formatGuestCount(verifyPricing.totalGuests)}) has been admitted.`,
        type: 'success',
        related_ref: verifyTarget.reference_no,
      });
    }

    // 3. Record payment
    const { data: payRow } = await supabase
      .from('payments')
      .insert({
        transaction_no: txNo,
        visit_id: visitRow.id,
        walkin_submission_id: verifyTarget.id,
        user_id: verifyTarget.user_id,
        amount: verifyPricing.totalAmount,
        method: verifyPayMethod,
        provider_reference: verifyPayRef.trim(),
        status: 'paid',
        recorded_by: staffProfile.id,
        verified_by: staffProfile.id,
        verified_at: new Date().toISOString(),
        shift_id: activeShift?.id ?? null,
        notes: 'Walk-in admission verified & settled at Reception & Cashier Desk.',
      })
      .select('*')
      .single();

    // 4. Issue System Payment Acknowledgement Receipt
    if (payRow) {
      const { data: recRow } = await supabase
        .from('receipts')
        .insert({
          receipt_no: recNo,
          payment_id: payRow.id,
          visit_id: visitRow.id,
          issued_by: staffProfile.id,
          snapshot: {
            document_type: 'System Payment Acknowledgement (Non-BIR Reference)',
            resort: settings.resort_name,
            visit_ref: visitRef,
            walkin_ref: verifyTarget.reference_no,
            guest_name: verifyTarget.representative_name,
            session: verifyPricing.session?.name,
            season: verifyPricing.seasonLabel,
            admission_lines: verifyPricing.admissionLines,
            cottage: verifyPricing.cottageLine?.name ?? 'None',
            total_paid: verifyPricing.totalAmount,
            payment_method: verifyPayMethod,
            staff: staffProfile.full_name || staffProfile.email,
          },
        })
        .select('*')
        .single();
      if (recRow) {
        setReceipts((prev) => [recRow as Receipt, ...prev]);
        setPrintReceipt(recRow as Receipt);
      }
      setPayments((prev) => [payRow as Payment, ...prev]);
    }

    await logAudit(
      'WALKIN_VERIFIED_AND_ADMITTED',
      'walkin_submissions',
      verifyTarget.id,
      verifyTarget.original_submission,
      {
        guest_breakdown: verifyCounts,
        cottage_id: verifyCottageId,
        final_total: verifyPricing.totalAmount,
        visit_ref: visitRef,
      },
      verifyCorrectionNote.trim() || 'Verified at reception counter'
    );

    setWalkins((prev) =>
      prev.map((w) =>
        w.id === verifyTarget.id
          ? { ...w, status: 'admitted', total_guests: verifyPricing.totalGuests, guest_breakdown: verifyCounts }
          : w
      )
    );
    setVisits((prev) => [visitRow as Visit, ...prev]);
    setVerifyTarget(null);
    setBusy(false);
    setBannerMsg({
      type: 'ok',
      text: `Admitted ${verifyTarget.representative_name} (${formatGuestCount(verifyPricing.totalGuests)}). Acknowledgement ${recNo} issued.`,
    });
    router.refresh();
  }

  async function handleManualWalkin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBannerMsg(null);
    const supabase = createClient();

    const { data: sub, error: subErr } = await supabase.rpc('submit_walkin_preregistration', {
      p_representative_name: mName.trim(),
      p_phone: mPhone.trim() || 'Walk-in Counter',
      p_email: '',
      p_visit_date: today,
      p_arrival_window: 'Counter Walk-In',
      p_session_id: mSessionId,
      p_guest_breakdown: mCounts,
      p_total_guests: manualPricing.totalGuests,
      p_preferred_cottage_id: mCottageId,
      p_special_notes: 'Staff-assisted counter registration',
      p_estimated_breakdown: { admissionLines: manualPricing.admissionLines },
      p_estimated_total: manualPricing.totalAmount,
    });

    if (subErr || !sub) {
      setBusy(false);
      setBannerMsg({ type: 'err', text: subErr?.message || 'Failed to register manual walk-in.' });
      return;
    }

    const createdSub = sub as WalkinSubmission;
    setWalkins((prev) => [createdSub, ...prev]);
    setManualOpen(false);
    setMName('');
    setMPhone('');
    setMCounts({ adult: 2 });
    setMCottageId(null);
    setBusy(false);
    openVerifyDrawer(createdSub);
    setBannerMsg({
      type: 'ok',
      text: `Manual walk-in ${createdSub.reference_no} created. Confirm payment below to complete admission.`,
    });
  }

  async function handleReleaseExpiredHolds() {
    setBusy(true);
    const supabase = createClient();
    const { data } = await supabase.rpc('release_expired_holds');
    setBusy(false);
    setBannerMsg({
      type: 'ok',
      text: `Expired hold sweep complete (${Number(data ?? 0)} expired hold(s) released).`,
    });
    router.refresh();
  }

  async function handleViewProof(proofPath: string) {
    const supabase = createClient();
    const { data } = await supabase.storage.from('payment-proofs').createSignedUrl(proofPath, 300);
    if (data?.signedUrl) {
      setProofPreviewUrl(data.signedUrl);
    }
  }

  async function handleVerifyReservationPayment(res: Reservation, pay: Payment, approve: boolean) {
    setBusy(true);
    setBannerMsg(null);
    const supabase = createClient();

    if (approve) {
      const newPaid = Number(res.amount_paid) + Number(pay.amount);
      const newBalance = Math.max(0, Number(res.total_amount) - newPaid);
      const nextPayStatus = newBalance <= 0 ? 'paid' : 'partially_paid';

      await supabase
        .from('payments')
        .update({
          status: 'paid',
          verified_by: staffProfile.id,
          verified_at: new Date().toISOString(),
          shift_id: activeShift?.id ?? null,
        })
        .eq('id', pay.id);

      await supabase
        .from('reservations')
        .update({
          amount_paid: newPaid,
          balance_due: newBalance,
          status: 'confirmed',
          payment_status: nextPayStatus,
          hold_expires_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', res.id);

      // Promote hold allocation to confirmed reservation allocation
      await supabase
        .from('cottage_allocations')
        .update({ allocation_type: 'reservation', hold_expires_at: null })
        .eq('reservation_id', res.id)
        .eq('status', 'active');

      const recNo = `ACK-${new Date().getFullYear()}-${makeRefSuffix(6)}`;
      const { data: recRow } = await supabase
        .from('receipts')
        .insert({
          receipt_no: recNo,
          payment_id: pay.id,
          reservation_id: res.id,
          issued_by: staffProfile.id,
          snapshot: {
            document_type: 'System Payment Acknowledgement (Non-BIR Reference)',
            resort: settings.resort_name,
            booking_ref: res.booking_ref,
            guest_name: res.guest_name,
            visit_date: res.visit_date,
            cottage: cottageById(res.cottage_id)?.name,
            amount_verified: pay.amount,
            total_reservation: res.total_amount,
            remaining_balance: newBalance,
            method: pay.method,
            provider_ref: pay.provider_reference,
            verified_by: staffProfile.full_name || staffProfile.email,
          },
        })
        .select('*')
        .single();
      if (recRow) setReceipts((prev) => [recRow as Receipt, ...prev]);

      if (res.user_id) {
        await supabase.from('notifications').insert({
          user_id: res.user_id,
          title: `Reservation Confirmed (${res.booking_ref})`,
          message: `Your payment of ${formatPHP(Number(pay.amount))} has been verified. Your cottage is confirmed for ${res.visit_date}.`,
          type: 'success',
          related_ref: res.booking_ref,
        });
      }

      await logAudit('PAYMENT_VERIFIED_RESERVATION_CONFIRMED', 'reservations', res.id, { status: res.status }, { status: 'confirmed', amount_paid: newPaid }, 'Manual proof verified');

      setReservations((prev) =>
        prev.map((r) =>
          r.id === res.id
            ? { ...r, status: 'confirmed', payment_status: nextPayStatus, amount_paid: newPaid, balance_due: newBalance }
            : r
        )
      );
      setPayments((prev) =>
        prev.map((p) =>
          p.id === pay.id ? { ...p, status: 'paid', shift_id: activeShift?.id ?? null } : p
        )
      );
      setBannerMsg({ type: 'ok', text: `Verified payment & confirmed reservation ${res.booking_ref}.` });
    } else {
      await supabase
        .from('payments')
        .update({
          status: 'failed',
          verified_by: staffProfile.id,
          verified_at: new Date().toISOString(),
          rejection_reason: 'Proof could not be reconciled by staff.',
        })
        .eq('id', pay.id);

      await supabase
        .from('reservations')
        .update({ status: 'pending_payment', payment_status: 'unpaid', updated_at: new Date().toISOString() })
        .eq('id', res.id);

      if (res.user_id) {
        await supabase.from('notifications').insert({
          user_id: res.user_id,
          title: `Payment Proof Needs Re-Upload (${res.booking_ref})`,
          message: 'Our cashier desk could not verify the uploaded payment proof. Please re-upload a clear screenshot or contact reception.',
          type: 'warning',
          related_ref: res.booking_ref,
        });
      }

      await logAudit('PAYMENT_PROOF_REJECTED', 'payments', pay.id, { status: pay.status }, { status: 'failed' }, 'Proof rejected by cashier');
      setPayments((prev) => prev.map((p) => (p.id === pay.id ? { ...p, status: 'failed' } : p)));
      setReservations((prev) =>
        prev.map((r) => (r.id === res.id ? { ...r, status: 'pending_payment', payment_status: 'unpaid' } : r))
      );
      setBannerMsg({ type: 'ok', text: `Rejected payment proof for ${res.booking_ref}. Guest notified.` });
    }

    setBusy(false);
    router.refresh();
  }

  function openCheckInModal(res: Reservation) {
    setCheckinTarget(res);
    setCheckinPayMethod('cash');
    setCheckinPayRef('');
  }

  async function handleConfirmCheckIn(e: React.FormEvent) {
    e.preventDefault();
    if (!checkinTarget) return;
    const res = checkinTarget;
    setBusy(true);
    setBannerMsg(null);
    const supabase = createClient();

    const stamp = makeRefSuffix(6);
    const visitRef = `V-${today.replaceAll('-', '')}-${stamp.slice(-4)}`;
    const balance = Number(res.balance_due);

    const { data: visitRow, error: vErr } = await supabase
      .from('visits')
      .insert({
        visit_ref: visitRef,
        reservation_id: res.id,
        user_id: res.user_id,
        guest_name: res.guest_name,
        phone: res.guest_phone,
        visit_date: res.visit_date,
        session_id: res.session_id,
        cottage_id: res.cottage_id,
        guest_breakdown: res.guest_breakdown,
        total_guests: res.total_guests,
        rate_snapshot: res.rate_snapshot,
        admission_subtotal: res.admission_subtotal,
        cottage_subtotal: res.cottage_subtotal,
        discount_amount: res.discount_amount,
        final_total: res.total_amount,
        amount_paid: res.total_amount,
        balance_due: 0,
        payment_status: 'paid',
        status: 'admitted',
        checked_in_by: staffProfile.id,
        notes: `Checked in from advance reservation ${res.booking_ref}`,
      })
      .select('*')
      .single();

    if (vErr || !visitRow) {
      setBusy(false);
      setBannerMsg({ type: 'err', text: vErr?.message || 'Check-in failed.' });
      return;
    }

    let issuedRecNo: string | null = null;
    if (balance > 0) {
      const txNo = `PAY-${new Date().getFullYear()}-${stamp}`;
      const recNo = `ACK-${new Date().getFullYear()}-${stamp}`;
      const { data: payRow } = await supabase
        .from('payments')
        .insert({
          transaction_no: txNo,
          reservation_id: res.id,
          visit_id: visitRow.id,
          user_id: res.user_id,
          amount: balance,
          method: checkinPayMethod,
          provider_reference: checkinPayRef.trim(),
          status: 'paid',
          recorded_by: staffProfile.id,
          verified_by: staffProfile.id,
          verified_at: new Date().toISOString(),
          shift_id: activeShift?.id ?? null,
          notes: `Remaining balance collected on arrival for ${res.booking_ref}`,
        })
        .select('*')
        .single();
      if (payRow) {
        setPayments((prev) => [payRow as Payment, ...prev]);
        const { data: recRow } = await supabase
          .from('receipts')
          .insert({
            receipt_no: recNo,
            payment_id: payRow.id,
            reservation_id: res.id,
            visit_id: visitRow.id,
            issued_by: staffProfile.id,
            snapshot: {
              document_type: 'System Payment Acknowledgement (Non-BIR Reference)',
              resort: settings.resort_name,
              booking_ref: res.booking_ref,
              visit_ref: visitRef,
              guest_name: res.guest_name,
              visit_date: res.visit_date,
              cottage: cottageById(res.cottage_id)?.name ?? 'None',
              balance_collected: balance,
              total_reservation: Number(res.total_amount),
              remaining_balance: 0,
              payment_method: checkinPayMethod,
              provider_ref: checkinPayRef.trim() || '—',
              staff: staffProfile.full_name || staffProfile.email,
            },
          })
          .select('*')
          .single();
        if (recRow) {
          issuedRecNo = recNo;
          setReceipts((prev) => [recRow as Receipt, ...prev]);
          setPrintReceipt(recRow as Receipt);
        }
      }
    }

    await supabase
      .from('reservations')
      .update({
        status: 'checked_in',
        payment_status: 'paid',
        amount_paid: res.total_amount,
        balance_due: 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', res.id);

    if (res.user_id) {
      await supabase.from('notifications').insert({
        user_id: res.user_id,
        title: `Checked In (${res.booking_ref})`,
        message: `Welcome to ${settings.resort_name}! Your group (${formatGuestCount(res.total_guests)}) is checked in${balance > 0 ? ` and remaining balance of ${formatPHP(balance)} has been settled` : ''}.`,
        type: 'success',
        related_ref: res.booking_ref,
      });
    }

    await logAudit('RESERVATION_CHECKED_IN', 'reservations', res.id, { status: res.status }, { status: 'checked_in', visit_ref: visitRef, balance_method: balance > 0 ? checkinPayMethod : 'none' });

    setReservations((prev) =>
      prev.map((r) =>
        r.id === res.id ? { ...r, status: 'checked_in', payment_status: 'paid', balance_due: 0, amount_paid: r.total_amount } : r
      )
    );
    setVisits((prev) => [visitRow as Visit, ...prev]);
    setCheckinTarget(null);
    setBusy(false);
    setBannerMsg({
      type: 'ok',
      text: `Checked in ${res.guest_name} (${res.booking_ref})${issuedRecNo ? `. Receipt ${issuedRecNo} issued.` : '.'}`,
    });
    router.refresh();
  }

  async function handleApproveCancellation(res: Reservation) {
    setBusy(true);
    const supabase = createClient();

    await supabase
      .from('reservations')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', res.id);

    await supabase
      .from('cottage_allocations')
      .update({ status: 'released' })
      .eq('reservation_id', res.id)
      .eq('status', 'active');

    if (res.user_id) {
      await supabase.from('notifications').insert({
        user_id: res.user_id,
        title: `Reservation Cancelled (${res.booking_ref})`,
        message: 'Your cancellation has been processed and the cottage slot has been released.',
        type: 'info',
        related_ref: res.booking_ref,
      });
    }

    await logAudit('RESERVATION_CANCELLED', 'reservations', res.id, { status: res.status }, { status: 'cancelled' }, res.cancellation_reason || 'Cancelled by staff');

    setReservations((prev) => prev.map((r) => (r.id === res.id ? { ...r, status: 'cancelled' } : r)));
    setBusy(false);
    setBannerMsg({ type: 'ok', text: `Cancelled ${res.booking_ref} and released cottage slot.` });
  }

  async function handleCheckoutVisit(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutTarget) return;
    setBusy(true);
    const supabase = createClient();
    const ot = Math.max(0, Number(overtimeFee) || 0);
    const newFinal = Number(checkoutTarget.final_total) + ot;

    await supabase
      .from('visits')
      .update({
        status: 'completed',
        actual_checkout_at: new Date().toISOString(),
        overtime_fee: ot,
        final_total: newFinal,
        amount_paid: newFinal,
        checked_out_by: staffProfile.id,
        notes: checkoutNotes.trim() || checkoutTarget.notes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', checkoutTarget.id);

    if (ot > 0) {
      const txNo = `PAY-${new Date().getFullYear()}-${makeRefSuffix(6)}`;
      const { data: otPay } = await supabase
        .from('payments')
        .insert({
          transaction_no: txNo,
          visit_id: checkoutTarget.id,
          user_id: checkoutTarget.user_id,
          amount: ot,
          method: 'cash',
          status: 'paid',
          recorded_by: staffProfile.id,
          verified_by: staffProfile.id,
          verified_at: new Date().toISOString(),
          shift_id: activeShift?.id ?? null,
          notes: 'Overtime / checkout adjustment collected.',
        })
        .select('*')
        .single();
      if (otPay) setPayments((prev) => [otPay as Payment, ...prev]);
    }

    if (checkoutTarget.reservation_id) {
      await supabase
        .from('reservations')
        .update({ status: 'completed', updated_at: new Date().toISOString() })
        .eq('id', checkoutTarget.reservation_id);
      await supabase
        .from('cottage_allocations')
        .update({ status: 'released' })
        .eq('reservation_id', checkoutTarget.reservation_id)
        .eq('status', 'active');
    }

    // Release any walk-in cottage allocation linked directly to this visit
    await supabase
      .from('cottage_allocations')
      .update({ status: 'released' })
      .eq('visit_id', checkoutTarget.id)
      .eq('status', 'active');

    // Sec. 7.5 & Acceptance Test #15: Move cottage into Cleaning turnover status!
    if (checkoutTarget.cottage_id) {
      await supabase
        .from('cottages')
        .update({ status: 'cleaning', updated_at: new Date().toISOString() })
        .eq('id', checkoutTarget.cottage_id);
      setCottages((prev) =>
        prev.map((c) => (c.id === checkoutTarget.cottage_id ? { ...c, status: 'cleaning' } : c))
      );
    }

    await logAudit('VISIT_CHECKED_OUT', 'visits', checkoutTarget.id, { status: 'admitted' }, { status: 'completed', overtime_fee: ot }, checkoutNotes);

    setVisits((prev) => prev.map((v) => (v.id === checkoutTarget.id ? { ...v, status: 'completed', overtime_fee: ot, final_total: newFinal } : v)));
    setCheckoutTarget(null);
    setOvertimeFee('0');
    setCheckoutNotes('');
    setBusy(false);
    setBannerMsg({
      type: 'ok',
      text: `Checked out ${checkoutTarget.guest_name}. Cottage moved to Cleaning status and live occupancy updated.`,
    });
    router.refresh();
  }

  async function handleUpdateCottageStatus(c: Cottage, nextStatus: Cottage['status']) {
    const supabase = createClient();
    const { error } = await supabase
      .from('cottages')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', c.id);
    if (!error) {
      await logAudit('COTTAGE_STATUS_UPDATED', 'cottages', c.id, { status: c.status }, { status: nextStatus });
      setCottages((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: nextStatus } : x)));
      setBannerMsg({ type: 'ok', text: `${c.name} (${c.code}) marked ${nextStatus}.` });
    }
  }

  async function handleOpenShift(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('cashier_shifts')
      .insert({
        staff_id: staffProfile.id,
        opening_cash: Number(openingCash) || 0,
        status: 'open',
      })
      .select('*')
      .single();
    setBusy(false);
    if (!error && data) {
      setActiveShift(data as CashierShift);
      setBannerMsg({ type: 'ok', text: 'Cashier shift opened.' });
    }
  }

  async function handleCloseShift(e: React.FormEvent) {
    e.preventDefault();
    if (!activeShift) return;
    setBusy(true);
    const shiftPayments = payments.filter((p) => p.shift_id === activeShift.id && p.status === 'paid');
    const cashSum = shiftPayments
      .filter((p) => p.method === 'cash')
      .reduce((s, p) => s + Number(p.amount), 0);
    const expectedCash = Number(activeShift.opening_cash) + cashSum;
    const actual = Number(closingCash) || 0;
    const discrepancy = actual - expectedCash;

    const supabase = createClient();
    await supabase
      .from('cashier_shifts')
      .update({
        closed_at: new Date().toISOString(),
        actual_closing_cash: actual,
        discrepancy,
        status: 'closed',
        notes: shiftNotes.trim(),
      })
      .eq('id', activeShift.id);

    await logAudit('CASHIER_SHIFT_CLOSED', 'cashier_shifts', activeShift.id, { status: 'open' }, { expectedCash, actual, discrepancy }, shiftNotes);
    setActiveShift(null);
    setClosingCash('');
    setShiftNotes('');
    setBusy(false);
    setBannerMsg({
      type: 'ok',
      text: `Shift closed. Expected cash: ${formatPHP(expectedCash)}, Actual: ${formatPHP(actual)}, Discrepancy: ${formatPHP(discrepancy)}.`,
    });
  }

  // Search filtering
  const q = searchQuery.trim().toLowerCase();
  const filteredWalkins = walkins.filter((w) =>
    !q
      ? true
      : [w.reference_no, w.qr_token, w.representative_name, w.phone, String(w.queue_number)]
          .join(' ')
          .toLowerCase()
          .includes(q)
  );
  const filteredReservations = reservations.filter((r) =>
    !q
      ? true
      : [r.booking_ref, r.qr_token, r.guest_name, r.guest_phone, cottageById(r.cottage_id)?.code ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q)
  );

  // Shift totals
  const shiftPayments = activeShift
    ? payments.filter((p) => p.shift_id === activeShift.id && p.status === 'paid')
    : [];
  const shiftCashTotal = shiftPayments
    .filter((p) => p.method === 'cash')
    .reduce((s, p) => s + Number(p.amount), 0);
  const shiftNonCashTotal = shiftPayments
    .filter((p) => p.method !== 'cash')
    .reduce((s, p) => s + Number(p.amount), 0);

  const cleaningCottagesCount = cottages.filter((c) => c.status === 'cleaning').length;
  const activeWalkinQueue = walkins.filter((w) =>
    ['submitted', 'waiting', 'called', 'verifying', 'awaiting_payment'].includes(w.status)
  );
  const firstName = (staffProfile.full_name || staffProfile.email || 'Staff').split(' ')[0];
  const meta = STAFF_TAB_META[tab];

  const sidebarItems: PortalSidebarItem[] = [
    { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'queue', label: 'Walk-In Queue', icon: ClipboardList, badge: queueWaitingCount },
    { key: 'reservations', label: 'Reservations & Proofs', icon: CreditCard, badge: pendingProofsCount },
    { key: 'occupancy', label: 'Check-In & Cottages', icon: Home, badge: activeVisits.length },
    { key: 'cashier', label: 'Cashier & Receipts', icon: Wallet },
  ];

  const bottomNavItems: PortalBottomNavItem[] = [
    { key: 'overview', label: 'Home', icon: LayoutDashboard, activeKeys: ['overview'] },
    { key: 'queue', label: 'Queue', icon: ClipboardList, activeKeys: ['queue'], badge: queueWaitingCount },
    { key: 'reservations', label: 'Bookings', icon: CreditCard, activeKeys: ['reservations'], badge: pendingProofsCount },
    { key: 'occupancy', label: 'Cottages', icon: Home, activeKeys: ['occupancy'], badge: activeVisits.length },
    { key: 'cashier', label: 'Cashier', icon: Wallet, activeKeys: ['cashier'] },
  ];

  const operationsLinks: PortalOperationsLink[] = [
    ...(staffProfile.role === 'admin'
      ? [{ label: 'Manager Admin', href: '/admin', icon: Shield, highlight: true }]
      : []),
    { label: 'Public Website', href: '/?preview=1', icon: ExternalLink },
  ];

  return (
    <PortalAppShell
      settings={settings}
      profile={staffProfile}
      roleBadge={staffProfile.role === 'admin' ? 'Admin · Desk Mode' : 'Reception & Cashier'}
      title={meta.title}
      subtitle={meta.subtitle}
      sidebarItems={sidebarItems}
      bottomNavItems={bottomNavItems}
      operationsLinks={operationsLinks}
      activeKey={tab}
      onSelectKey={selectTab}
      headerAction={
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          className="btn-sand !py-2 !px-3.5 !text-[12px]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Manual Walk-In</span>
          <span className="sm:hidden">Walk-In</span>
        </button>
      }
    >
      <div className="space-y-6">
        {/* Capacity Warning Alert (Sec. 10.4) */}
        {poolCapPct >= 80 && (
          <div className="flex items-center gap-3 rounded-xl border border-[#E8BEBE] bg-[#FBEAEA] px-5 py-3.5 text-[13.5px] text-[#8B2C2C]">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              <strong>Pool Capacity Alert ({poolCapPct}%):</strong> {currentAdmittedGuests} guests
              currently admitted out of {settings.max_pool_capacity} safe pool capacity limit.
            </span>
          </div>
        )}

        {bannerMsg && (
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13.5px] ${
              bannerMsg.type === 'ok'
                ? 'border-[#B8DDD5] bg-[#E6F3F0] text-[#14594C]'
                : 'border-[#E8BEBE] bg-[#FBEAEA] text-[#8B2C2C]'
            }`}
          >
            <span>{bannerMsg.text}</span>
            <button
              type="button"
              onClick={() => setBannerMsg(null)}
              className="text-xs font-semibold uppercase shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 0: ROLE-BASED STAFF OPERATIONS DASHBOARD                   */}
        {/* ============================================================== */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {/* 1. Photo-Backed Operations Hero Card */}
            <div className="relative overflow-hidden rounded-3xl bg-teal-deep text-white shadow-md">
              <Image
                src="/images/hero-spring.jpg"
                alt={settings.resort_name}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 1080px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#102420]/94 via-[#16302B]/68 to-[#16302B]/32" />

              <div className="relative z-10 flex min-h-[250px] flex-col justify-between gap-6 p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-3 py-1 text-[11.5px] font-medium text-white/95 backdrop-blur-xs">
                      <Droplets className="h-3.5 w-3.5 text-emerald-300" />
                      {settings.operating_hours_label}
                    </span>
                    <button
                      type="button"
                      onClick={() => selectTab('cashier')}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold backdrop-blur-xs cursor-pointer ${
                        activeShift
                          ? 'border-emerald-300/40 bg-emerald-950/50 text-emerald-200'
                          : 'border-amber-300/40 bg-amber-950/50 text-amber-200'
                      }`}
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      {activeShift
                        ? `Shift Open · ${formatPHP(shiftCashTotal + shiftNonCashTotal)}`
                        : 'Shift Closed'}
                    </button>
                  </div>
                  <StatusBadge status={settings.operating_status} className="!py-0.5" />
                </div>

                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-[28px] sm:text-[34px] font-semibold leading-tight">
                      Front Desk · {firstName}
                    </h2>
                    <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-white/85">
                      {settings.water_condition_note || settings.tagline}
                    </p>
                  </div>

                  {/* Integrated Live Pool Capacity Strip */}
                  <div className="flex flex-col gap-4 rounded-2xl border border-white/15 bg-[#102420]/55 p-4 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className="font-semibold uppercase tracking-[0.08em] text-emerald-200">
                          Live Spring Capacity
                        </span>
                        <span className="font-semibold text-white">
                          {currentAdmittedGuests} / {settings.max_pool_capacity} admitted ({poolCapPct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                        <div
                          className={`h-full rounded-full transition-all ${
                            poolCapPct >= 85
                              ? 'bg-rose-400'
                              : poolCapPct >= 65
                                ? 'bg-amber-300'
                                : 'bg-emerald-400'
                          }`}
                          style={{ width: `${poolCapPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setManualOpen(true)}
                        className="btn-sand !py-2 !px-4 !text-[12.5px]"
                      >
                        <UserPlus className="h-4 w-4" /> Manual Walk-In
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTab(activeShift ? 'queue' : 'cashier')}
                        className="rounded-full border border-white/25 bg-white/10 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-white/20 transition cursor-pointer"
                      >
                        {activeShift ? 'Open Queue' : 'Open Shift'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Urgent Attention Strip */}
            {(pendingProofsCount > 0 || queueWaitingCount > 0 || cleaningCottagesCount > 0) && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {pendingProofsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => selectTab('reservations')}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#BDD3E3] bg-[#E8F0F6] p-4 text-left hover:border-[#8DB4CE] transition cursor-pointer"
                  >
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-booking">
                        Needs Verification
                      </p>
                      <p className="mt-0.5 font-display text-[22px] font-semibold text-teal-deep">
                        {pendingProofsCount} Deposit {pendingProofsCount === 1 ? 'Proof' : 'Proofs'}
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-teal-booking shrink-0" />
                  </button>
                )}

                {queueWaitingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => selectTab('queue')}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E7C6B5] bg-[#FDF1EB] p-4 text-left hover:border-sand transition cursor-pointer"
                  >
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-sand-dark">
                        Awaiting Reception
                      </p>
                      <p className="mt-0.5 font-display text-[22px] font-semibold text-teal-deep">
                        {queueWaitingCount} Walk-In {queueWaitingCount === 1 ? 'Group' : 'Groups'}
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-sand shrink-0" />
                  </button>
                )}

                {cleaningCottagesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => selectTab('occupancy')}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E7CFA1] bg-[#FBF3E4] p-4 text-left hover:border-[#D4AE6A] transition cursor-pointer"
                  >
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7D5211]">
                        Turnover Needed
                      </p>
                      <p className="mt-0.5 font-display text-[22px] font-semibold text-teal-deep">
                        {cleaningCottagesCount} Cleaning
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-[#7D5211] shrink-0" />
                  </button>
                )}
              </div>
            )}

            {/* 3. Compact Live KPI Grid */}
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              <div className="rounded-2xl border border-stone-line bg-white p-4 shadow-xs">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
                  Expected Today
                </span>
                <p className="mt-1 font-display text-[30px] font-semibold text-teal-deep">
                  {expectedConfirmedGuestsToday}
                </p>
                <p className="text-[12px] text-teal-deep/60">Confirmed guests</p>
              </div>

              <div className="rounded-2xl border border-stone-line bg-white p-4 shadow-xs">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
                  Available Cottages
                </span>
                <p className="mt-1 font-display text-[30px] font-semibold text-[#14594C]">
                  {availableCottagesCount}
                  <span className="text-[14px] font-normal text-teal-deep/55">/{cottages.length}</span>
                </p>
                <p className="text-[12px] text-teal-deep/60">Ready for guests</p>
              </div>

              <div className="rounded-2xl border border-stone-line bg-white p-4 shadow-xs">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
                  Active Groups
                </span>
                <p className="mt-1 font-display text-[30px] font-semibold text-teal-booking">
                  {activeVisits.length}
                </p>
                <p className="text-[12px] text-teal-deep/60">Currently admitted</p>
              </div>

              <button
                type="button"
                onClick={() => selectTab('cashier')}
                className="rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-teal-booking transition cursor-pointer"
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
                  Cashier Shift
                </span>
                <p className="mt-1 font-display text-[24px] font-semibold text-teal-deep">
                  {activeShift ? 'OPEN' : 'CLOSED'}
                </p>
                <p className="text-[12px] text-teal-deep/60">
                  {activeShift ? formatPHP(shiftCashTotal + shiftNonCashTotal) : 'Tap to open shift'}
                </p>
              </button>
            </div>

            {/* 4. Quick Desk Actions */}
            <div>
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-deep/60">
                Quick Desk Actions
              </p>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => setManualOpen(true)}
                  className="flex flex-col gap-2 rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-sand transition cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sand/12 text-sand">
                    <UserPlus className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-semibold text-[14px] text-teal-deep">Manual Walk-In</span>
                  <span className="text-[12px] text-teal-deep/60">Register at counter</span>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('reservations')}
                  className="flex flex-col gap-2 rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-teal-booking transition cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-booking/12 text-teal-booking">
                    <CreditCard className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-semibold text-[14px] text-teal-deep">Verify Proofs</span>
                  <span className="text-[12px] text-teal-deep/60">
                    {pendingProofsCount} pending deposit{pendingProofsCount === 1 ? '' : 's'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('occupancy')}
                  className="flex flex-col gap-2 rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-teal-deep transition cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F3F0] text-[#14594C]">
                    <Sparkles className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-semibold text-[14px] text-teal-deep">Cottage Turnover</span>
                  <span className="text-[12px] text-teal-deep/60">
                    {cleaningCottagesCount} awaiting cleaning
                  </span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleReleaseExpiredHolds}
                  className="flex flex-col gap-2 rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-teal-booking transition disabled:opacity-60 cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cream text-teal-deep">
                    <RefreshCw className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-semibold text-[14px] text-teal-deep">Release Holds</span>
                  <span className="text-[12px] text-teal-deep/60">Clear expired slots</span>
                </button>
              </div>
            </div>

            {/* 5. Live Desk Preview Grid */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Next in Walk-In Queue */}
              <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-[20px] font-semibold text-teal-deep">
                    Next in Walk-In Queue
                  </h3>
                  <button
                    type="button"
                    onClick={() => selectTab('queue')}
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-sand-dark hover:underline cursor-pointer"
                  >
                    View All <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {activeWalkinQueue.length === 0 ? (
                  <p className="rounded-xl bg-canvas/70 py-8 text-center text-[13.5px] text-teal-deep/60">
                    No walk-in guests waiting right now.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activeWalkinQueue.slice(0, 3).map((w) => (
                      <div
                        key={w.id}
                        className="rounded-xl border border-stone-line/80 bg-canvas/45 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[14.5px] text-teal-deep">
                              #{w.queue_number} · {w.representative_name}
                            </p>
                            <p className="text-[12px] text-teal-deep/65">
                              {formatGuestCount(w.total_guests)} · {sessionById(w.session_id)?.name} ·{' '}
                              {formatPHP(Number(w.estimated_total))}
                            </p>
                          </div>
                          <StatusBadge status={w.status} />
                        </div>
                        <div className="flex gap-2">
                          {w.status === 'waiting' && (
                            <button
                              type="button"
                              onClick={() => handleCallQueue(w)}
                              className="btn-outline-sand flex-1 !py-1.5 !text-[12px]"
                            >
                              Call
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openVerifyDrawer(w)}
                            className="btn-sand flex-1 !py-1.5 !text-[12px]"
                          >
                            Verify &amp; Admit
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Currently Admitted Inside */}
              <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-[20px] font-semibold text-teal-deep">
                    Currently Admitted Inside
                  </h3>
                  <button
                    type="button"
                    onClick={() => selectTab('occupancy')}
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-sand-dark hover:underline cursor-pointer"
                  >
                    View All <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {activeVisits.length === 0 ? (
                  <p className="rounded-xl bg-canvas/70 py-8 text-center text-[13.5px] text-teal-deep/60">
                    No groups currently checked in inside the resort.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activeVisits.slice(0, 3).map((v) => (
                      <div
                        key={v.id}
                        className="flex flex-col gap-2.5 rounded-xl border border-stone-line/80 bg-canvas/45 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[14.5px] text-teal-deep">
                            {v.guest_name}
                          </p>
                          <p className="text-[12px] text-teal-deep/65">
                            {formatGuestCount(v.total_guests)} ·{' '}
                            {v.cottage_id
                              ? `${cottageById(v.cottage_id)?.code}`
                              : 'General Admission'}{' '}
                            · In {formatManilaTime(v.actual_checkin_at)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutTarget(v);
                            setOvertimeFee('0');
                            setCheckoutNotes('');
                          }}
                          className="btn-outline-sand !py-1.5 !px-3.5 !text-[12px] shrink-0"
                        >
                          <LogOut className="h-3.5 w-3.5" /> Check Out
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Search & Hold Release Bar (on Queue & Reservations tabs) */}
        {(tab === 'queue' || tab === 'reservations') && (
          <div className="flex flex-col gap-3 rounded-2xl border border-stone-line bg-white p-4 shadow-xs md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-xl">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-teal-deep/50" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search reference (W-..., R-...), scan/paste QR token, guest name, or phone..."
                className="input-editorial !pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleReleaseExpiredHolds}
                className="btn-outline-sand !px-4 !py-2.5 !text-[12px]"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Release Expired Holds
              </button>
            </div>
          </div>
        )}

      {/* ============================================================== */}
      {/* TAB 1: RECEPTION WALK-IN QUEUE                                 */}
      {/* ============================================================== */}
      {tab === 'queue' && (
        <>
          {/* Mobile Stacked Queue Cards */}
          <div className="md:hidden space-y-3">
            {filteredWalkins.length === 0 ? (
              <div className="rounded-2xl border border-stone-line bg-white p-8 text-center text-teal-deep/60 shadow-xs">
                No walk-in submissions matching your search.
              </div>
            ) : (
              filteredWalkins.map((w) => (
                <div
                  key={w.id}
                  className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-display text-[20px] font-semibold text-teal-deep">
                        Queue #{w.queue_number}
                      </span>
                      <span className="block text-[11.5px] text-teal-deep/60">{w.reference_no}</span>
                    </div>
                    <StatusBadge status={w.status} />
                  </div>

                  <div className="text-[13.5px] space-y-1">
                    <p className="font-semibold text-teal-deep">{w.representative_name}</p>
                    <a
                      href={`tel:${w.phone.replace(/\s+/g, '')}`}
                      className="text-[12.5px] text-teal-booking hover:underline"
                    >
                      {w.phone}
                    </a>
                    <p className="text-[12.5px] text-teal-deep/70">
                      {w.visit_date} · {sessionById(w.session_id)?.name} · {w.arrival_window}
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-canvas/65 px-3 py-2 text-[13px]">
                    <span>
                      <strong>{formatGuestCount(w.total_guests)}</strong>
                      {w.preferred_cottage_id
                        ? ` · Pref: ${cottageById(w.preferred_cottage_id)?.code}`
                        : ''}
                    </span>
                    <strong className="text-teal-deep">
                      {formatPHP(Number(w.estimated_total))}
                    </strong>
                  </div>

                  <div className="flex gap-2">
                    {w.status === 'waiting' && (
                      <button
                        type="button"
                        onClick={() => handleCallQueue(w)}
                        className="btn-outline-sand flex-1 !px-3 !py-2.5 !text-[12.5px]"
                      >
                        Call
                      </button>
                    )}
                    {['submitted', 'waiting', 'called', 'verifying', 'awaiting_payment'].includes(
                      w.status
                    ) && (
                      <button
                        type="button"
                        onClick={() => openVerifyDrawer(w)}
                        className="btn-sand flex-1 !px-3 !py-2.5 !text-[12.5px]"
                      >
                        Verify &amp; Admit
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Queue Table */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-stone-line bg-white shadow-xs">
          <table className="w-full min-w-[820px] text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-line bg-canvas/60 text-[11px] uppercase tracking-[0.14em] text-teal-deep/70">
                <th className="p-3.5">Queue / Ref</th>
                <th className="p-3.5">Guest Representative</th>
                <th className="p-3.5">Date &amp; Session</th>
                <th className="p-3.5">Declared Group</th>
                <th className="p-3.5">Est. Total</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-line/70 text-[13.5px]">
              {filteredWalkins.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-teal-deep/60">
                    No walk-in submissions matching your search.
                  </td>
                </tr>
              ) : (
                filteredWalkins.map((w) => (
                  <tr key={w.id} className="hover:bg-canvas/25">
                    <td className="p-3.5">
                      <span className="font-display text-[17px] font-bold text-teal-deep">
                        #{w.queue_number}
                      </span>
                      <span className="block text-[11.5px] text-teal-deep/65">{w.reference_no}</span>
                    </td>
                    <td className="p-3.5">
                      <span className="block font-medium">{w.representative_name}</span>
                      <span className="text-[12px] text-teal-deep/65">{w.phone}</span>
                    </td>
                    <td className="p-3.5">
                      <span className="block">{w.visit_date}</span>
                      <span className="text-[12px] text-teal-deep/65">
                        {sessionById(w.session_id)?.name} · {w.arrival_window}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <strong>{formatGuestCount(w.total_guests)}</strong>
                      {w.preferred_cottage_id && (
                        <span className="block text-[12px] text-teal-booking">
                          Pref: {cottageById(w.preferred_cottage_id)?.code}
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 font-medium">{formatPHP(Number(w.estimated_total))}</td>
                    <td className="p-3.5">
                      <StatusBadge status={w.status} />
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex gap-2">
                        {w.status === 'waiting' && (
                          <button
                            type="button"
                            onClick={() => handleCallQueue(w)}
                            className="btn-outline-sand !px-3 !py-1.5 !text-[11px]"
                          >
                            Call
                          </button>
                        )}
                        {['submitted', 'waiting', 'called', 'verifying', 'awaiting_payment'].includes(
                          w.status
                        ) && (
                          <button
                            type="button"
                            onClick={() => openVerifyDrawer(w)}
                            className="btn-sand !px-3.5 !py-1.5 !text-[11px]"
                          >
                            Verify &amp; Admit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        </>
      )}

      {/* ============================================================== */}
      {/* TAB 2: ADVANCE RESERVATIONS & PAYMENT PROOF VERIFICATION       */}
      {/* ============================================================== */}
      {tab === 'reservations' && (
        <div className="space-y-4">
          {filteredReservations.length === 0 ? (
            <div className="rounded-2xl border border-stone-line bg-white p-8 text-center text-teal-deep/65 shadow-xs">
              No reservations found.
            </div>
          ) : (
            filteredReservations.map((res) => {
              const cottage = cottageById(res.cottage_id);
              const session = sessionById(res.session_id);
              const pendingPay = payments.find(
                (p) => p.reservation_id === res.id && p.status === 'for_verification'
              );

              return (
                <div key={res.id} className="rounded-2xl border border-stone-line bg-white p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-line/70 pb-3">
                    <div>
                      <span className="font-display text-[12px] font-semibold uppercase tracking-[0.16em] text-sand-dark">
                        {res.booking_ref}
                      </span>
                      <h3 className="font-display text-[22px] font-medium text-teal-deep">
                        {res.guest_name} · {cottage?.name} ({cottage?.code})
                      </h3>
                      <p className="text-[13px] text-teal-deep/70">
                        {res.visit_date} · {session?.name} · {formatGuestCount(res.total_guests)} · {res.guest_phone}
                      </p>
                      {formatGuestBreakdown(res.guest_breakdown, categories) && (
                        <p className="mt-1 inline-flex items-center rounded-lg bg-cream px-2.5 py-0.5 text-[12px] font-semibold text-teal-deep">
                          Breakdown: {formatGuestBreakdown(res.guest_breakdown, categories)}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <StatusBadge status={res.status} />
                      <StatusBadge status={res.payment_status} />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 text-[13.5px]">
                    <div className="flex flex-wrap gap-x-6 gap-y-1">
                      <span>
                        Total: <strong>{formatPHP(Number(res.total_amount))}</strong>
                      </span>
                      <span>
                        Deposit Req: <strong>{formatPHP(Number(res.deposit_required))}</strong>
                      </span>
                      <span>
                        Paid: <strong className="text-[#14594C]">{formatPHP(Number(res.amount_paid))}</strong>
                      </span>
                      <span>
                        Balance: <strong className="text-[#7D5211]">{formatPHP(Number(res.balance_due))}</strong>
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {res.status === 'confirmed' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openCheckInModal(res)}
                          className="btn-teal !px-4 !py-2 !text-[12px]"
                        >
                          <LogIn className="h-3.5 w-3.5" /> Check In &amp; Settle Balance
                        </button>
                      )}
                      {['pending_payment', 'payment_verification', 'confirmed', 'cancellation_requested'].includes(
                        res.status
                      ) && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleApproveCancellation(res)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#E8BEBE] px-3.5 py-2 text-[12px] font-semibold text-[#8B2C2C] hover:bg-[#FBEAEA] cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Cancel &amp; Release
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Manual Payment Proof Verification Tray (Sec. 11.3) */}
                  {pendingPay && (
                    <div className="rounded-xl border border-[#BDD3E3] bg-[#E8F0F6]/60 p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div className="text-[13.5px]">
                        <p className="font-semibold text-teal-deep">
                          Payment Proof Awaiting Verification: {formatPHP(Number(pendingPay.amount))}{' '}
                          via {pendingPay.method.toUpperCase()}
                        </p>
                        <p className="text-[12.5px] text-teal-deep/75">
                          Tx: {pendingPay.transaction_no} · Ref: {pendingPay.provider_reference || 'N/A'}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {pendingPay.proof_url && (
                          <button
                            type="button"
                            onClick={() => handleViewProof(pendingPay.proof_url)}
                            className="btn-outline-sand !px-3.5 !py-1.5 !text-[11.5px] bg-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" /> Inspect Proof
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleVerifyReservationPayment(res, pendingPay, true)}
                          className="btn-sand !px-4 !py-1.5 !text-[11.5px]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Confirm
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleVerifyReservationPayment(res, pendingPay, false)}
                          className="rounded-full border border-[#E8BEBE] bg-white px-3.5 py-1.5 text-[11.5px] font-semibold text-[#8B2C2C] hover:bg-[#FBEAEA] cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}

                  {(res.change_request_note || res.cancellation_reason) && (
                    <div className="rounded-xl border border-[#E7CFA1] bg-[#FBF3E4] p-3 text-[13px] text-[#7D5211]">
                      <strong>Guest Request Note:</strong>{' '}
                      {res.change_request_note || res.cancellation_reason}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: ACTIVE VISITS (CHECK-OUT) + LIVE COTTAGE TURNOVER BOARD */}
      {/* ============================================================== */}
      {tab === 'occupancy' && (
        <div className="space-y-8">
          <div>
            <h2 className="font-display text-[22px] font-semibold mb-4">
              Currently Admitted Groups ({activeVisits.length})
            </h2>

            {/* Mobile Stacked Active Visit Cards */}
            <div className="md:hidden space-y-3">
              {activeVisits.length === 0 ? (
                <div className="rounded-2xl border border-stone-line bg-white p-7 text-center text-teal-deep/60 shadow-xs">
                  No groups currently admitted inside the resort.
                </div>
              ) : (
                activeVisits.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-teal-booking">
                          {v.visit_ref}
                        </p>
                        <p className="font-semibold text-[16px] text-teal-deep">{v.guest_name}</p>
                        <p className="text-[12.5px] text-teal-deep/70">
                          {formatGuestCount(v.total_guests)} · {sessionById(v.session_id)?.name}
                        </p>
                      </div>
                      <span className="rounded-full bg-cream px-2.5 py-1 text-[11.5px] font-semibold text-teal-deep">
                        {formatManilaTime(v.actual_checkin_at)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-canvas/65 px-3 py-2 text-[13px]">
                      <span>
                        {v.cottage_id
                          ? `${cottageById(v.cottage_id)?.name} (${cottageById(v.cottage_id)?.code})`
                          : 'General Admission'}
                      </span>
                      <strong>{formatPHP(Number(v.final_total))}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutTarget(v);
                        setOvertimeFee('0');
                        setCheckoutNotes('');
                      }}
                      className="btn-outline-sand w-full !py-2.5 !text-[12.5px]"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Check Out
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Active Visits Table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-stone-line bg-white shadow-xs">
              <table className="w-full min-w-[740px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-line bg-canvas/60 text-[11px] uppercase tracking-[0.14em] text-teal-deep/70">
                    <th className="p-3.5">Visit Ref</th>
                    <th className="p-3.5">Guest Group</th>
                    <th className="p-3.5">Check-In Time</th>
                    <th className="p-3.5">Cottage</th>
                    <th className="p-3.5">Paid Total</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-line/70 text-[13.5px]">
                  {activeVisits.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-7 text-center text-teal-deep/60">
                        No groups currently admitted inside the resort.
                      </td>
                    </tr>
                  ) : (
                    activeVisits.map((v) => (
                      <tr key={v.id}>
                        <td className="p-3.5 font-medium">{v.visit_ref}</td>
                        <td className="p-3.5">
                          <span className="font-medium">{v.guest_name}</span>
                          <span className="block text-[12px] text-teal-deep/65">
                            {formatGuestCount(v.total_guests)} · {sessionById(v.session_id)?.name}
                          </span>
                        </td>
                        <td className="p-3.5">{formatManilaTime(v.actual_checkin_at)}</td>
                        <td className="p-3.5">
                          {v.cottage_id
                            ? `${cottageById(v.cottage_id)?.name} (${cottageById(v.cottage_id)?.code})`
                            : 'General Admission'}
                        </td>
                        <td className="p-3.5 font-semibold">{formatPHP(Number(v.final_total))}</td>
                        <td className="p-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setCheckoutTarget(v);
                              setOvertimeFee('0');
                              setCheckoutNotes('');
                            }}
                            className="btn-outline-sand !px-3.5 !py-1.5 !text-[11.5px]"
                          >
                            <LogOut className="h-3.5 w-3.5" /> Check Out
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cottage Turnover & Cleaning Status Board */}
          <div>
            <h2 className="font-display text-[22px] font-semibold mb-4">
              Live Cottage Turnover Board
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {cottages.map((c) => {
                const occupant = activeVisits.find((v) => v.cottage_id === c.id);
                const isOccupied = Boolean(occupant);
                return (
                <div key={c.id} className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-display font-semibold uppercase tracking-[0.16em] text-sand-dark">
                        {c.code}
                      </span>
                      <h3 className="font-display text-[19px] font-medium text-teal-deep">
                        {c.name}
                      </h3>
                    </div>
                    <StatusBadge status={isOccupied ? 'occupied' : c.status} />
                  </div>
                  <p className="text-[12.5px] text-teal-deep/70">
                    {c.zone} · Max {c.max_capacity} guests
                  </p>
                  {occupant && (
                    <p className="rounded-lg bg-cream px-2.5 py-1 text-[12px] font-medium text-teal-deep">
                      In use: {occupant.guest_name} ({formatGuestCount(occupant.total_guests)})
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {!isOccupied && c.status !== 'available' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateCottageStatus(c, 'available')}
                        className="btn-sand !px-3 !py-1.5 !text-[11px]"
                      >
                        <Sparkles className="h-3 w-3" /> Mark Available
                      </button>
                    )}
                    {!isOccupied && c.status !== 'cleaning' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateCottageStatus(c, 'cleaning')}
                        className="btn-outline-sand !px-3 !py-1.5 !text-[11px]"
                      >
                        Cleaning
                      </button>
                    )}
                    {!isOccupied && c.status !== 'maintenance' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateCottageStatus(c, 'maintenance')}
                        className="rounded-full border border-[#E8BEBE] px-2.5 py-1.5 text-[11px] font-semibold text-[#8B2C2C] hover:bg-[#FBEAEA] cursor-pointer"
                      >
                        Maint.
                      </button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: CASHIER SHIFT & RECEIPTS                                */}
      {/* ============================================================== */}
      {tab === 'cashier' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-2xl border border-stone-line bg-white p-6 shadow-xs space-y-5">
            <h2 className="font-display text-[22px] font-semibold">
              Cashier Shift Control
            </h2>

            {!activeShift ? (
              <form onSubmit={handleOpenShift} className="space-y-4">
                <p className="text-[13.5px] text-teal-deep/75">
                  Open your cashier shift to attribute cash and e-wallet collections cleanly to your
                  daily shift reconciliation.
                </p>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                    Opening Cash Float (PHP)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={openingCash}
                    onChange={(e) => setOpeningCash(e.target.value)}
                    className="input-editorial"
                  />
                </div>
                <button type="submit" disabled={busy} className="btn-sand w-full">
                  Open My Cashier Shift
                </button>
              </form>
            ) : (
              <form onSubmit={handleCloseShift} className="space-y-4">
                <div className="rounded-xl border border-[#B8DDD5] bg-[#E6F3F0] p-4 text-[13.5px] text-[#14594C] space-y-1">
                  <p className="font-semibold">Shift Active since {formatManilaTime(activeShift.opened_at)}</p>
                  <p>Opening Cash Float: {formatPHP(Number(activeShift.opening_cash))}</p>
                  <p>Cash Collected: {formatPHP(shiftCashTotal)}</p>
                  <p>Non-Cash (GCash / Bank / Card): {formatPHP(shiftNonCashTotal)}</p>
                  <p className="font-semibold border-t border-[#B8DDD5] pt-1 mt-1">
                    Expected Drawer Cash: {formatPHP(Number(activeShift.opening_cash) + shiftCashTotal)}
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                    Actual Counted Drawer Cash (PHP) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={closingCash}
                    onChange={(e) => setClosingCash(e.target.value)}
                    className="input-editorial"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                    Closing Notes / Discrepancy Explanation
                  </label>
                  <textarea
                    rows={2}
                    value={shiftNotes}
                    onChange={(e) => setShiftNotes(e.target.value)}
                    className="input-editorial"
                  />
                </div>

                <button type="submit" disabled={busy} className="btn-teal w-full">
                  Close Cashier Shift
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-stone-line bg-white p-6 shadow-xs space-y-4">
            <h2 className="font-display text-[22px] font-semibold">
              Issued System Payment Acknowledgements
            </h2>
            <div className="divide-y divide-stone-line/70">
              {receipts.slice(0, 12).map((rec) => (
                <div key={rec.id} className="flex items-center justify-between py-3 text-[13.5px]">
                  <div>
                    <p className="font-semibold text-teal-deep">{rec.receipt_no}</p>
                    <p className="text-[12px] text-teal-deep/65">
                      {formatManilaDateTime(rec.issued_at)} ·{' '}
                      {String(rec.snapshot?.guest_name ?? '')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintReceipt(rec)}
                    className="btn-outline-sand !px-3.5 !py-1.5 !text-[11.5px]"
                  >
                    <Printer className="h-3.5 w-3.5" /> View / Print
                  </button>
                </div>
              ))}
              {receipts.length === 0 && (
                <p className="py-6 text-center text-teal-deep/60">No payment acknowledgements issued yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 1: WALK-IN VERIFICATION & CASHIER SETTLEMENT (Sec. 9.4)  */}
      {/* ============================================================== */}
      {verifyTarget && verifyPricing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto backdrop-blur-xs">
          <form
            onSubmit={handleCompleteWalkinAdmission}
            className="w-full max-w-2xl rounded-2xl border border-stone-line bg-white p-7 shadow-xl space-y-5 my-8"
          >
            <div className="flex items-start justify-between border-b border-stone-line pb-3">
              <div>
                <span className="font-display text-[12px] font-semibold uppercase tracking-[0.18em] text-sand-dark">
                  Reception Verification · Queue #{verifyTarget.queue_number}
                </span>
                <h3 className="font-display text-[26px] font-semibold text-teal-deep">
                  {verifyTarget.representative_name} ({verifyTarget.reference_no})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="text-xs uppercase text-teal-deep/60 hover:text-teal-deep cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* Editable Headcount Verification */}
            <div>
              <span className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-2">
                Confirm Actual Guest Breakdown (Original Declared: {verifyTarget.total_guests})
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between border border-stone-line px-3 py-2 text-[13px]"
                  >
                    <span>{cat.name.split(' ')[0]}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setVerifyCounts((p) => ({
                            ...p,
                            [cat.code]: Math.max(0, (p[cat.code] ?? 0) - 1),
                          }))
                        }
                        className="border border-stone-line p-0.5 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-semibold">{verifyCounts[cat.code] ?? 0}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setVerifyCounts((p) => ({
                            ...p,
                            [cat.code]: (p[cat.code] ?? 0) + 1,
                          }))
                        }
                        className="border border-stone-line p-0.5 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                  Confirmed Session
                </label>
                <select
                  value={verifySessionId}
                  onChange={(e) => setVerifySessionId(Number(e.target.value))}
                  className="input-editorial"
                >
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({formatTime12h(s.start_time)}–{formatTime12h(s.end_time)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                  Assign Available Cottage
                </label>
                <select
                  value={verifyCottageId ?? ''}
                  onChange={(e) => setVerifyCottageId(e.target.value ? Number(e.target.value) : null)}
                  className="input-editorial"
                >
                  <option value="">No Cottage (General Admission)</option>
                  {cottages
                    .filter((c) => c.status === 'available' && c.walkin_eligible && !occupiedCottageIds.has(c.id))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code} · Max {c.max_capacity})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                  Payment Method
                </label>
                <select
                  value={verifyPayMethod}
                  onChange={(e) => setVerifyPayMethod(e.target.value as PaymentMethod)}
                  className="input-editorial"
                >
                  <option value="cash">Cash</option>
                  <option value="gcash">GCash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="card">Card Terminal</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                  Provider Ref (if non-cash)
                </label>
                <input
                  value={verifyPayRef}
                  onChange={(e) => setVerifyPayRef(e.target.value)}
                  className="input-editorial"
                  placeholder="Optional ref #"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                  Approved Adjustment (PHP)
                </label>
                <input
                  type="number"
                  min="0"
                  value={verifyDiscount}
                  onChange={(e) => setVerifyDiscount(Number(e.target.value) || 0)}
                  className="input-editorial"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Correction / Verification / Override Notes (Audited)
              </label>
              <input
                value={verifyCorrectionNote}
                onChange={(e) => setVerifyCorrectionNote(e.target.value)}
                className="input-editorial"
                placeholder="e.g. Verified 1 OSCA ID; updated child count from 2 to 1"
              />
            </div>

            {/* Live Recalculated Total */}
            <div className="rounded-xl border border-teal-deep bg-canvas/50 p-4 space-y-1 text-[13.5px]">
              <div className="flex justify-between">
                <span>Admission ({verifyPricing.totalGuests} guests · {verifyPricing.seasonLabel})</span>
                <span>{formatPHP(verifyPricing.admissionSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Cottage Charge</span>
                <span>{formatPHP(verifyPricing.cottageSubtotal)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-line pt-2 font-bold text-[17px] text-teal-deep">
                <span>Final Verified Amount Due</span>
                <span>{formatPHP(verifyPricing.totalAmount)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="btn-outline-sand !py-2.5 !px-5 !text-[12px]"
              >
                Cancel
              </button>
              <button type="submit" disabled={busy || verifyPricing.totalGuests <= 0} className="btn-sand !py-2.5 !px-6 !text-[12px]">
                {busy ? 'Processing...' : 'Record Payment, Issue Receipt & Admit'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: MANUAL WALK-IN COUNTER FALLBACK (Sec. 5.6)            */}
      {/* ============================================================== */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleManualWalkin}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-stone-line bg-white p-7 shadow-xl space-y-4"
          >
            <h3 className="font-display text-[24px] font-semibold">
              Manual Counter Walk-In Registration
            </h3>
            <p className="text-[13px] text-teal-deep/70">
              Fallback workflow for guests arriving without a smartphone or online account.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                className="input-editorial"
                placeholder="Main Guest Name *"
              />
              <input
                value={mPhone}
                onChange={(e) => setMPhone(e.target.value)}
                className="input-editorial"
                placeholder="Mobile Number (optional)"
              />
            </div>
            <select
              value={mSessionId}
              onChange={(e) => setMSessionId(Number(e.target.value))}
              className="input-editorial"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between border border-stone-line px-3 py-1.5 text-[13px]">
                  <span>{cat.name.split(' ')[0]}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMCounts((p) => ({ ...p, [cat.code]: Math.max(0, (p[cat.code] ?? 0) - 1) }))}
                      className="border border-stone-line px-1.5 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-5 text-center font-semibold">{mCounts[cat.code] ?? 0}</span>
                    <button
                      type="button"
                      onClick={() => setMCounts((p) => ({ ...p, [cat.code]: (p[cat.code] ?? 0) + 1 }))}
                      className="border border-stone-line px-1.5 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <select
              value={mCottageId ?? ''}
              onChange={(e) => setMCottageId(e.target.value ? Number(e.target.value) : null)}
              className="input-editorial"
            >
              <option value="">No Cottage</option>
              {cottages
                .filter((c) => c.status === 'available' && c.walkin_eligible && !occupiedCottageIds.has(c.id))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code} · Max {c.max_capacity})
                  </option>
                ))}
            </select>
            <div className="flex justify-between border-t border-stone-line pt-3 font-semibold">
              <span>Computed Total ({manualPricing.totalGuests} guests)</span>
              <span>{formatPHP(manualPricing.totalAmount)}</span>
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setManualOpen(false)} className="btn-outline-sand !py-2 !px-4 !text-[12px]">
                Cancel
              </button>
              <button type="submit" disabled={busy || manualPricing.totalGuests <= 0} className="btn-sand !py-2 !px-5 !text-[12px]">
                Create &amp; Verify
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2B: RESERVATION CHECK-IN & BALANCE SETTLEMENT */}
      {checkinTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmCheckIn}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-stone-line bg-white p-7 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between border-b border-stone-line pb-3">
              <div>
                <span className="font-display text-[11.5px] font-semibold uppercase tracking-[0.16em] text-teal-booking">
                  Check-In &amp; Settlement · {checkinTarget.booking_ref}
                </span>
                <h3 className="font-display text-[24px] font-semibold text-teal-deep">
                  {checkinTarget.guest_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckinTarget(null)}
                className="text-xs uppercase text-teal-deep/60 hover:text-teal-deep cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="rounded-xl border border-stone-line bg-canvas/60 p-4 space-y-1.5 text-[13.5px]">
              <p>
                <strong>Cottage:</strong> {cottageById(checkinTarget.cottage_id)?.name} (
                {cottageById(checkinTarget.cottage_id)?.code})
              </p>
              <p>
                <strong>Group Size:</strong> {formatGuestCount(checkinTarget.total_guests)}
              </p>
              {formatGuestBreakdown(checkinTarget.guest_breakdown, categories) && (
                <p className="font-semibold text-teal-booking">
                  Breakdown: {formatGuestBreakdown(checkinTarget.guest_breakdown, categories)}
                </p>
              )}
              <p className="text-[12px] text-teal-deep/65">
                Verify original Senior Citizen / PWD IDs before completing check-in if applicable.
              </p>
            </div>

            {Number(checkinTarget.balance_due) > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-teal-deep bg-cream px-4 py-3 text-[15px] font-semibold text-teal-deep">
                  <span>Remaining Balance Due</span>
                  <span>{formatPHP(Number(checkinTarget.balance_due))}</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                      Payment Method
                    </label>
                    <select
                      value={checkinPayMethod}
                      onChange={(e) => setCheckinPayMethod(e.target.value as PaymentMethod)}
                      className="input-editorial"
                    >
                      <option value="cash">Cash</option>
                      <option value="gcash">GCash</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="card">Card Terminal</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                      Provider Ref (if non-cash)
                    </label>
                    <input
                      value={checkinPayRef}
                      onChange={(e) => setCheckinPayRef(e.target.value)}
                      className="input-editorial"
                      placeholder="Optional ref #"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#B8DDD5] bg-[#E6F3F0] px-4 py-3 text-[13.5px] font-medium text-[#14594C]">
                Reservation is fully paid. Ready to check in!
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCheckinTarget(null)}
                className="btn-outline-sand !py-2.5 !px-5 !text-[12px]"
              >
                Cancel
              </button>
              <button type="submit" disabled={busy} className="btn-sand !py-2.5 !px-6 !text-[12px]">
                {busy
                  ? 'Processing...'
                  : Number(checkinTarget.balance_due) > 0
                    ? 'Settle Balance, Issue Receipt & Check In'
                    : 'Confirm Check-In'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: CHECK-OUT & COTTAGE TURNOVER                          */}
      {/* ============================================================== */}
      {checkoutTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <form onSubmit={handleCheckoutVisit} className="w-full max-w-md rounded-2xl border border-stone-line bg-white p-7 shadow-xl space-y-4">
            <h3 className="font-display text-[22px] font-semibold">
              Check Out Group ({checkoutTarget.visit_ref})
            </h3>
            <p className="text-[13.5px] text-teal-deep/75">
              Guest: <strong>{checkoutTarget.guest_name}</strong> ({checkoutTarget.total_guests} guests).
              {checkoutTarget.cottage_id
                ? ` Checking out will set ${cottageById(checkoutTarget.cottage_id)?.name} to Cleaning status.`
                : ''}
            </p>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Overtime / Additional Charge (PHP)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={overtimeFee}
                onChange={(e) => setOvertimeFee(e.target.value)}
                className="input-editorial"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Checkout / Incident Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={checkoutNotes}
                onChange={(e) => setCheckoutNotes(e.target.value)}
                className="input-editorial"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setCheckoutTarget(null)} className="btn-outline-sand !py-2 !px-4 !text-[12px]">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="btn-teal !py-2 !px-5 !text-[12px]">
                Complete Check-Out
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: PROOF PREVIEW */}
      {proofPreviewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="max-w-xl w-full rounded-2xl border border-stone-line bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[20px] font-semibold">
                Uploaded Payment Proof
              </h3>
              <button
                type="button"
                onClick={() => setProofPreviewUrl(null)}
                className="text-xs font-semibold uppercase text-teal-deep/70 cursor-pointer"
              >
                Close
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={proofPreviewUrl} alt="Guest payment proof" className="max-h-[70vh] w-full rounded-xl object-contain border border-stone-line" />
          </div>
        </div>
      )}

      {/* MODAL 5: PRINTABLE SYSTEM PAYMENT ACKNOWLEDGEMENT */}
      {printReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="max-w-lg w-full rounded-2xl border border-teal-deep bg-white p-7 shadow-xl space-y-4">
            <div className="border-b border-stone-line pb-3 text-center">
              <p className="font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-sand-dark">
                System Payment Acknowledgement · Non-BIR Reference
              </p>
              <h3 className="font-display text-[26px] font-bold text-teal-deep mt-1">
                {settings.resort_name}
              </h3>
              <p className="text-[12px] text-teal-deep/65">
                {printReceipt.receipt_no} · {formatManilaDateTime(printReceipt.issued_at)}
              </p>
            </div>
            <div className="space-y-1.5 text-[13.5px]">
              {Object.entries(printReceipt.snapshot).map(([k, v]) => {
                if (v === null || v === undefined || typeof v === 'object') return null;
                const display = /(method)/i.test(k)
                  ? formatPaymentMethod(String(v))
                  : typeof v === 'number' &&
                      /(amount|total|balance|paid|subtotal|fee|collected|verified)/i.test(k)
                    ? formatPHP(v)
                    : String(v);
                return (
                  <div key={k} className="flex justify-between gap-4">
                    <span className="capitalize text-teal-deep/70">{k.replaceAll('_', ' ')}:</span>
                    <strong className="text-right">{display}</strong>
                  </div>
                );
              })}
            </div>
            <div className="no-print flex justify-end gap-3 border-t border-stone-line pt-4">
              <button type="button" onClick={() => setPrintReceipt(null)} className="btn-outline-sand !py-2 !px-4 !text-[12px]">
                Close
              </button>
              <button type="button" onClick={() => window.print()} className="btn-sand !py-2 !px-5 !text-[12px]">
                <Printer className="h-4 w-4" /> Print Acknowledgement
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </PortalAppShell>
  );
}
