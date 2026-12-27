'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Bell,
  CalendarCheck2,
  CheckCircle2,
  CreditCard,
  Printer,
  QrCode,
  Upload,
  User,
  XCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatPHP } from '@/lib/pricing';
import { StatusBadge } from '@/components/StatusBadge';
import type {
  Cottage,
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
}

type PortalTab = 'reservations' | 'walkins' | 'payments' | 'notifications' | 'profile';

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
}: GuestPortalClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<PortalTab>('reservations');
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

  // Profile editor
  const [fullName, setFullName] = useState(initialProfile.full_name);
  const [phone, setPhone] = useState(initialProfile.phone ?? '');
  const [emergencyContact, setEmergencyContact] = useState(initialProfile.emergency_contact ?? '');
  const [profileSaved, setProfileSaved] = useState(false);

  // Active receipt preview
  const [activeReceipt, setActiveReceipt] = useState<Receipt | null>(null);

  const cottageById = (id: number | null) => cottages.find((c) => c.id === id);
  const sessionById = (id: number) => sessions.find((s) => s.id === id);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function handleUploadProof(e: React.FormEvent, res: Reservation) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const supabase = createClient();

    let proofUrl = '';
    if (proofFile) {
      const ext = proofFile.name.split('.').pop() || 'png';
      const storagePath = `${initialProfile.id}/${res.booking_ref}-${Date.now()}.${ext}`;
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

    const txNo = `PAY-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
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
      .update({ status: 'payment_verification' })
      .eq('id', res.id);

    setReservations((prev) =>
      prev.map((r) => (r.id === res.id ? { ...r, status: 'payment_verification' } : r))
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
    <div className="space-y-8">
      {/* Quick KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs">
          <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
            Cottage Reservations
          </span>
          <p className="mt-1 font-display text-[32px] font-semibold text-teal-deep">
            {reservations.length}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs">
          <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
            Walk-In Queue Passes
          </span>
          <p className="mt-1 font-display text-[32px] font-semibold text-teal-deep">
            {walkins.length}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs">
          <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
            Completed / Active Visits
          </span>
          <p className="mt-1 font-display text-[32px] font-semibold text-teal-deep">
            {visits.length}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs">
          <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
            Unread Notifications
          </span>
          <p className="mt-1 font-display text-[32px] font-semibold text-sand">
            {unreadCount}
          </p>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-xl border border-[#B8DDD5] bg-[#E6F3F0] px-5 py-3.5 text-[14px] text-[#14594C]">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs font-semibold uppercase cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Portal Tab Navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-stone-line bg-white p-1.5 w-fit max-w-full">
        {(
          [
            { id: 'reservations', label: 'My Reservations', icon: CalendarCheck2 },
            { id: 'walkins', label: 'Walk-In Passes', icon: QrCode },
            { id: 'payments', label: 'Payments & Acknowledgements', icon: CreditCard },
            { id: 'notifications', label: `Notifications (${unreadCount})`, icon: Bell },
            { id: 'profile', label: 'My Profile', icon: User },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition cursor-pointer ${
                tab === item.id
                  ? 'bg-teal-deep text-white shadow-xs'
                  : 'text-teal-deep/65 hover:bg-cream hover:text-teal-deep'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: RESERVATIONS */}
      {tab === 'reservations' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[24px] font-semibold uppercase tracking-[0.12em]">
              Advance Cottage Reservations
            </h2>
            <Link href="/reserve" className="btn-sand !py-2.5 !px-5 !text-[12.5px]">
              + New Cottage Reservation
            </Link>
          </div>

          {reservations.length === 0 ? (
            <div className="rounded-2xl border border-stone-line bg-white p-10 text-center shadow-xs">
              <p className="font-display text-2xl text-teal-deep">No advance reservations yet.</p>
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

                return (
                  <div key={res.id} className="rounded-2xl border border-stone-line bg-white p-6 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-line/70 pb-4">
                      <div>
                        <span className="font-display text-[12px] font-semibold uppercase tracking-[0.18em] text-sand-dark">
                          {res.booking_ref}
                        </span>
                        <h3 className="font-display text-[24px] font-medium text-teal-deep">
                          {cottage?.name ?? `Cottage #${res.cottage_id}`} ({cottage?.code})
                        </h3>
                        <p className="text-[13.5px] text-teal-deep/75">
                          {res.visit_date} · {session?.name} · {res.total_guests} guests
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <StatusBadge status={res.status} />
                        <StatusBadge status={res.payment_status} />
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-12 items-center">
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
                            Hold expires at: {new Date(res.hold_expires_at).toLocaleTimeString()}
                          </p>
                        )}
                      </div>

                      <div className="md:col-span-4 flex flex-wrap gap-2 md:justify-end">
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
                        className="mt-5 rounded-xl border border-stone-line bg-cream/70 p-5 space-y-4"
                      >
                        <p className="font-display text-[14px] font-semibold uppercase tracking-[0.14em] text-teal-deep">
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
                        <button type="submit" disabled={busy} className="btn-sand !py-2 !px-5 !text-[12px]">
                          {busy ? 'Uploading...' : 'Submit for Staff Verification'}
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: WALK-IN QUEUE PASSES */}
      {tab === 'walkins' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[24px] font-semibold uppercase tracking-[0.12em]">
              My Walk-In Queue Submissions
            </h2>
            <Link href="/walk-in" className="btn-sand !py-2.5 !px-5 !text-[12.5px]">
              + New Walk-In Pre-Registration
            </Link>
          </div>

          {walkins.length === 0 ? (
            <div className="rounded-2xl border border-stone-line bg-white p-10 text-center text-teal-deep/70 shadow-xs">
              No walk-in pre-registrations submitted under this account.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {walkins.map((w) => (
                <div key={w.id} className="rounded-2xl border border-stone-line bg-white p-6 shadow-xs space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-display text-[12px] font-semibold uppercase tracking-[0.18em] text-sand-dark">
                        Queue #{w.queue_number} · {w.reference_no}
                      </span>
                      <p className="text-[14px] font-medium text-teal-deep mt-0.5">
                        {w.visit_date} · {w.arrival_window}
                      </p>
                    </div>
                    <StatusBadge status={w.status} />
                  </div>

                  <div className="flex items-center gap-4 border-t border-stone-line/70 pt-4">
                    <div className="border border-stone-line p-2 bg-canvas/30">
                      <QRCodeSVG value={`tampisaw:walkin:${w.qr_token}`} size={86} />
                    </div>
                    <div className="text-[13.5px] space-y-1">
                      <p>
                        <strong>Guests:</strong> {w.total_guests}
                      </p>
                      <p>
                        <strong>Session:</strong> {sessionById(w.session_id)?.name}
                      </p>
                      <p>
                        <strong>Estimated Fee:</strong> {formatPHP(Number(w.estimated_total))}
                      </p>
                    </div>
                  </div>

                  {['submitted', 'waiting'].includes(w.status) && (
                    <button
                      type="button"
                      onClick={() => handleCancelWalkin(w.id)}
                      className="text-[12px] font-display font-semibold uppercase tracking-[0.14em] text-[#8B2C2C] hover:underline cursor-pointer"
                    >
                      Cancel Queue Pass
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PAYMENTS & RECEIPTS */}
      {tab === 'payments' && (
        <div className="space-y-6">
          <h2 className="font-display text-[24px] font-semibold uppercase tracking-[0.12em]">
            Payment Records &amp; System Acknowledgements
          </h2>

          <div className="overflow-x-auto rounded-2xl border border-stone-line bg-white shadow-xs">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-line bg-canvas/60 text-[11px] uppercase tracking-[0.14em] text-teal-deep/70">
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
                      <tr key={p.id}>
                        <td className="p-3.5 font-medium">{p.transaction_no}</td>
                        <td className="p-3.5">{new Date(p.created_at).toLocaleString()}</td>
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
                              className="inline-flex items-center gap-1 text-[12px] font-display font-semibold uppercase tracking-[0.12em] text-teal-booking hover:underline cursor-pointer"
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
            <div className="rounded-2xl border border-teal-deep bg-white p-7 shadow-xs space-y-3">
              <div className="flex items-start justify-between border-b border-stone-line pb-3">
                <div>
                  <p className="font-display text-[12px] font-semibold uppercase tracking-[0.2em] text-sand-dark">
                    System Payment Acknowledgement (Non-BIR Reference)
                  </p>
                  <h3 className="font-display text-[26px] font-semibold text-teal-deep">
                    {activeReceipt.receipt_no}
                  </h3>
                  <p className="text-[12.5px] text-teal-deep/65">
                    {settings.resort_name} · Issued {new Date(activeReceipt.issued_at).toLocaleString()}
                  </p>
                </div>
                <div className="no-print flex gap-2">
                  <button type="button" onClick={() => window.print()} className="btn-sand !py-1.5 !px-4 !text-[11.5px]">
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveReceipt(null)}
                    className="btn-outline-sand !py-1.5 !px-4 !text-[11.5px]"
                  >
                    Close
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap font-body text-[13.5px] bg-canvas/40 p-4 border border-stone-line">
                {JSON.stringify(activeReceipt.snapshot, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: NOTIFICATIONS */}
      {tab === 'notifications' && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="rounded-2xl border border-stone-line bg-white p-8 text-center text-teal-deep/65 shadow-xs">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 rounded-2xl border p-5 ${
                  n.is_read ? 'border-stone-line bg-white' : 'border-sand bg-cream'
                }`}
              >
                <div>
                  <h3 className="font-medium text-teal-deep">{n.title}</h3>
                  <p className="mt-1 text-[13.5px] text-teal-deep/80">{n.message}</p>
                  <p className="mt-1 text-[11.5px] text-teal-deep/55">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="text-[11.5px] font-display font-semibold uppercase tracking-[0.14em] text-teal-booking hover:underline shrink-0 cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: PROFILE */}
      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-xl rounded-2xl border border-stone-line bg-white p-8 shadow-xs space-y-4">
          <h2 className="font-display text-[22px] font-semibold uppercase tracking-[0.14em]">
            Guest Profile Details
          </h2>
          <p className="text-[13px] text-teal-deep/65">
            Account Role: <strong className="uppercase">{initialProfile.role}</strong> · Email:{' '}
            <strong>{initialProfile.email}</strong>
          </p>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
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
            <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
              Mobile Number
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input-editorial"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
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
            <p className="inline-flex items-center gap-1.5 text-[13px] text-[#14594C]">
              <CheckCircle2 className="h-4 w-4" /> Profile updated successfully.
            </p>
          )}

          <button type="submit" disabled={busy} className="btn-sand">
            {busy ? 'Saving...' : 'Save Contact Details'}
          </button>
        </form>
      )}

      {/* Change / Cancellation Request Modal */}
      {requestTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitRequest}
            className="w-full max-w-lg rounded-2xl border border-stone-line bg-white p-7 shadow-xl space-y-4"
          >
            <h3 className="font-display text-[22px] font-semibold uppercase tracking-[0.12em] text-teal-deep">
              {requestTarget.type === 'change_requested'
                ? 'Request Reservation Change'
                : 'Request Cancellation'}
            </h3>
            <p className="text-[13px] text-teal-deep/75 border border-stone-line bg-canvas/50 p-3.5">
              <strong>Applicable Policy:</strong>{' '}
              {requestTarget.type === 'change_requested'
                ? settings.policy_rescheduling
                : settings.policy_cancellation}
            </p>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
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
                className="btn-outline-sand !py-2 !px-5 !text-[12px]"
              >
                Close
              </button>
              <button type="submit" disabled={busy} className="btn-sand !py-2 !px-5 !text-[12px]">
                {busy ? 'Submitting...' : 'Submit Request for Staff Review'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
