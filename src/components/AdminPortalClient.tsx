'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  BarChart3,
  Calculator,
  Download,
  FileText,
  Home,
  Megaphone,
  Printer,
  Settings,
  Shield,
  Tag,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  calculateResortPricing,
  formatPHP,
  getTodayManilaISO,
} from '@/lib/pricing';
import { StatusBadge } from '@/components/StatusBadge';
import type {
  Addon,
  AdmissionRateRule,
  Announcement,
  AuditLog,
  Cottage,
  CottageRateRule,
  GuestCategory,
  Payment,
  Profile,
  Reservation,
  ResortSettings,
  SpecialDate,
  TimeSession,
  Visit,
} from '@/types/resort';

interface InquiryRow {
  id: number;
  sender_name: string;
  sender_email: string;
  sender_phone: string;
  preferred_contact: string;
  subject: string;
  message: string;
  status: 'new' | 'in_progress' | 'answered' | 'closed';
  created_at: string;
}

interface AdminPortalClientProps {
  adminProfile: Profile;
  settings: ResortSettings;
  categories: GuestCategory[];
  sessions: TimeSession[];
  specialDates: SpecialDate[];
  admissionRules: AdmissionRateRule[];
  cottages: Cottage[];
  cottageRules: CottageRateRule[];
  addons: Addon[];
  announcements: Announcement[];
  inquiries: InquiryRow[];
  profiles: Profile[];
  reservations: Reservation[];
  visits: Visit[];
  payments: Payment[];
  auditLogs: AuditLog[];
}

type AdminTab = 'reports' | 'pricing' | 'inventory' | 'settings' | 'cms' | 'users_audit';

export function AdminPortalClient({
  adminProfile,
  settings: initialSettings,
  categories,
  sessions,
  specialDates: initialSpecialDates,
  admissionRules: initialAdmissionRules,
  cottages: initialCottages,
  cottageRules: initialCottageRules,
  addons: initialAddons,
  announcements: initialAnnouncements,
  inquiries: initialInquiries,
  profiles: initialProfiles,
  reservations,
  visits,
  payments,
  auditLogs: initialAuditLogs,
}: AdminPortalClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>('reports');
  const [settings, setSettings] = useState(initialSettings);
  const [specialDates, setSpecialDates] = useState(initialSpecialDates);
  const [admissionRules, setAdmissionRules] = useState(initialAdmissionRules);
  const [cottages, setCottages] = useState(initialCottages);
  const [cottageRules, setCottageRules] = useState(initialCottageRules);
  const [addons, setAddons] = useState(initialAddons);
  const [announcements, setAnnouncements] = useState(initialAnnouncements);
  const [inquiries, setInquiries] = useState(initialInquiries);
  const [profiles, setProfiles] = useState(initialProfiles);
  const [auditLogs, setAuditLogs] = useState(initialAuditLogs);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Pricing Simulator state (Sec. 13.2)
  const [simDate, setSimDate] = useState(() => getTodayManilaISO());
  const [simSessionId, setSimSessionId] = useState<number>(sessions[0]?.id ?? 1);
  const [simCottageId, setSimCottageId] = useState<number | null>(cottages[0]?.id ?? null);
  const [simAdults, setSimAdults] = useState(2);
  const [simChildren, setSimChildren] = useState(1);
  const [simSeniors, setSimSeniors] = useState(0);

  // Add Special Date form
  const [newSpecDate, setNewSpecDate] = useState('');
  const [newSpecLabel, setNewSpecLabel] = useState('');
  const [newSpecType, setNewSpecType] = useState<'peak' | 'holiday' | 'promo' | 'closed'>('peak');

  // New Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annSeverity, setAnnSeverity] = useState<'info' | 'advisory' | 'closure'>('info');

  // New Addon form
  const [newAddonName, setNewAddonName] = useState('');
  const [newAddonCat, setNewAddonCat] = useState<Addon['category']>('dining');
  const [newAddonPrice, setNewAddonPrice] = useState('500');
  const [newAddonMode, setNewAddonMode] = useState<Addon['pricing_mode']>('per_stay');

  // Report date range
  const [reportScope, setReportScope] = useState<'all' | 'today'>('all');
  const today = getTodayManilaISO();

  async function recordAudit(
    action: string,
    entityType: string,
    entityId: string | number,
    oldVal: Record<string, unknown> | null,
    newVal: Record<string, unknown> | null,
    reason = ''
  ) {
    const supabase = createClient();
    const { data } = await supabase
      .from('audit_logs')
      .insert({
        actor_id: adminProfile.id,
        actor_email: adminProfile.email ?? '',
        actor_role: adminProfile.role,
        action,
        entity_type: entityType,
        entity_id: String(entityId),
        old_values: oldVal,
        new_values: newVal,
        reason,
      })
      .select('*')
      .single();
    if (data) setAuditLogs((prev) => [data as AuditLog, ...prev]);
  }

  // Report Calculations (Sec. 14)
  const scopedVisits = reportScope === 'today' ? visits.filter((v) => v.visit_date === today) : visits;
  const scopedReservations =
    reportScope === 'today' ? reservations.filter((r) => r.visit_date === today) : reservations;
  const scopedPaidPayments = payments.filter((p) => {
    if (p.status !== 'paid') return false;
    if (reportScope === 'today') return p.created_at.slice(0, 10) === today;
    return true;
  });

  const totalRevenue = scopedPaidPayments.reduce((s, p) => s + Number(p.amount), 0);
  const admissionRev = scopedVisits.reduce((s, v) => s + Number(v.admission_subtotal), 0);
  const cottageRev = scopedVisits.reduce((s, v) => s + Number(v.cottage_subtotal), 0);
  const addonRev = scopedVisits.reduce((s, v) => s + Number(v.addons_subtotal), 0);
  const totalGuestsServed = scopedVisits.reduce((s, v) => s + Number(v.total_guests), 0);

  const methodTotals = useMemo(() => {
    const map: Record<string, number> = { cash: 0, gcash: 0, bank_transfer: 0, card: 0 };
    for (const p of scopedPaidPayments) {
      map[p.method] = (map[p.method] ?? 0) + Number(p.amount);
    }
    return map;
  }, [scopedPaidPayments]);

  const cottageStats = useMemo(() => {
    return cottages.map((c) => {
      const cVisits = scopedVisits.filter((v) => v.cottage_id === c.id);
      const cRes = scopedReservations.filter((r) => r.cottage_id === c.id);
      const rev = cVisits.reduce((s, v) => s + Number(v.cottage_subtotal), 0);
      return { cottage: c, visitsCount: cVisits.length, reservationsCount: cRes.length, revenue: rev };
    });
  }, [cottages, scopedVisits, scopedReservations]);

  const simPricing = useMemo(
    () =>
      calculateResortPricing({
        visitDate: simDate,
        sessionId: simSessionId,
        guestBreakdown: { adult: simAdults, child: simChildren, senior: simSeniors },
        cottageId: simCottageId,
        selectedAddons: [],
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
      simDate,
      simSessionId,
      simAdults,
      simChildren,
      simSeniors,
      simCottageId,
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

  function exportReportCSV() {
    const header = ['Visit Ref', 'Date', 'Guests', 'Admission PHP', 'Cottage PHP', 'Addons PHP', 'Overtime PHP', 'Final Total PHP', 'Status'];
    const rows = scopedVisits.map((v) => [
      v.visit_ref,
      v.visit_date,
      v.total_guests,
      v.admission_subtotal,
      v.cottage_subtotal,
      v.addons_subtotal,
      v.overtime_fee,
      v.final_total,
      v.status,
    ]);
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tampisaw-operations-report-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleUpdateAdmissionRule(rule: AdmissionRateRule, newAmount: number) {
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('admission_rate_rules')
      .update({ amount: newAmount })
      .eq('id', rule.id);
    setBusy(false);
    if (error) {
      setMsg({ type: 'err', text: error.message });
      return;
    }
    await recordAudit('ADMISSION_RATE_UPDATED', 'admission_rate_rules', rule.id, { amount: rule.amount }, { amount: newAmount }, `Updated ${rule.name}`);
    setAdmissionRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, amount: newAmount } : r)));
    setMsg({ type: 'ok', text: `Updated ${rule.name} to ${formatPHP(newAmount)}. Historical receipts preserved.` });
  }

  async function handleUpdateCottageRule(rule: CottageRateRule, newAmount: number) {
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('cottage_rate_rules')
      .update({ amount: newAmount })
      .eq('id', rule.id);
    setBusy(false);
    if (error) {
      setMsg({ type: 'err', text: error.message });
      return;
    }
    await recordAudit('COTTAGE_RATE_UPDATED', 'cottage_rate_rules', rule.id, { amount: rule.amount }, { amount: newAmount });
    setCottageRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, amount: newAmount } : r)));
    setMsg({ type: 'ok', text: `Updated cottage rate rule #${rule.id} to ${formatPHP(newAmount)}.` });
  }

  async function handleAddSpecialDate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('special_dates')
      .insert({
        date_value: newSpecDate,
        label: newSpecLabel.trim(),
        season_type: newSpecType,
      })
      .select('*')
      .single();
    setBusy(false);
    if (error) {
      setMsg({ type: 'err', text: error.message });
      return;
    }
    if (data) setSpecialDates((prev) => [...prev, data as SpecialDate]);
    await recordAudit('SPECIAL_DATE_ADDED', 'special_dates', newSpecDate, null, { label: newSpecLabel, season_type: newSpecType });
    setNewSpecDate('');
    setNewSpecLabel('');
    setMsg({ type: 'ok', text: 'Special date added to pricing calendar.' });
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('resort_settings')
      .update({
        resort_name: settings.resort_name,
        operating_hours_label: settings.operating_hours_label,
        operating_status: settings.operating_status,
        water_condition_note: settings.water_condition_note,
        max_daily_capacity: Number(settings.max_daily_capacity),
        max_pool_capacity: Number(settings.max_pool_capacity),
        hold_expiry_minutes: Number(settings.hold_expiry_minutes),
        turnover_buffer_minutes: Number(settings.turnover_buffer_minutes),
        deposit_percent: Number(settings.deposit_percent),
        policy_cancellation: settings.policy_cancellation,
        policy_rescheduling: settings.policy_rescheduling,
        policy_noshow: settings.policy_noshow,
        updated_at: new Date().toISOString(),
        updated_by: adminProfile.id,
      })
      .eq('id', 1);
    setBusy(false);
    if (error) {
      setMsg({ type: 'err', text: error.message });
      return;
    }
    await recordAudit('RESORT_SETTINGS_UPDATED', 'resort_settings', 1, null, {
      operating_status: settings.operating_status,
      max_daily_capacity: settings.max_daily_capacity,
      deposit_percent: settings.deposit_percent,
    });
    setMsg({ type: 'ok', text: 'Resort settings updated and published live.' });
    router.refresh();
  }

  async function handleToggleCottageEligibility(c: Cottage, field: 'reservation_eligible' | 'walkin_eligible') {
    const nextVal = !c[field];
    const supabase = createClient();
    const { error } = await supabase.from('cottages').update({ [field]: nextVal }).eq('id', c.id);
    if (!error) {
      setCottages((prev) => prev.map((x) => (x.id === c.id ? { ...x, [field]: nextVal } : x)));
      await recordAudit('COTTAGE_CONFIG_UPDATED', 'cottages', c.id, { [field]: c[field] }, { [field]: nextVal });
    }
  }

  async function handleAddAddon(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const code = `ADD-${Date.now().toString().slice(-4)}`;
    const supabase = createClient();
    const { data, error } = await supabase
      .from('addons')
      .insert({
        code,
        name: newAddonName.trim(),
        category: newAddonCat,
        description: 'Resort curated add-on package.',
        inclusions: ['Prepared fresh for your session'],
        pricing_mode: newAddonMode,
        price: Number(newAddonPrice) || 0,
        image_url: '/images/spring-pool.jpg',
        is_active: true,
      })
      .select('*')
      .single();
    setBusy(false);
    if (!error && data) {
      setAddons((prev) => [...prev, data as Addon]);
      setNewAddonName('');
      await recordAudit('ADDON_CREATED', 'addons', (data as Addon).id, null, { name: newAddonName, price: newAddonPrice });
      setMsg({ type: 'ok', text: `Add-on "${newAddonName}" added to pre-checkout catalogue.` });
    }
  }

  async function handlePublishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('announcements')
      .insert({
        title: annTitle.trim(),
        body: annBody.trim(),
        severity: annSeverity,
        is_pinned: annSeverity === 'closure',
        is_active: true,
        created_by: adminProfile.id,
      })
      .select('*')
      .single();
    setBusy(false);
    if (!error && data) {
      setAnnouncements((prev) => [data as Announcement, ...prev]);
      setAnnTitle('');
      setAnnBody('');
      await recordAudit('ANNOUNCEMENT_PUBLISHED', 'announcements', (data as Announcement).id, null, { title: annTitle });
      setMsg({ type: 'ok', text: 'Announcement published to public landing page.' });
    }
  }

  async function handleUpdateInquiryStatus(id: number, status: InquiryRow['status']) {
    const supabase = createClient();
    const { error } = await supabase
      .from('inquiries')
      .update({ status, handled_by: adminProfile.id })
      .eq('id', id);
    if (!error) {
      setInquiries((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
    }
  }

  async function handleUpdateUserRole(target: Profile, newRole: Profile['role']) {
    if (target.id === adminProfile.id && newRole !== 'admin') {
      setMsg({ type: 'err', text: 'You cannot demote your own active admin account.' });
      return;
    }
    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq('id', target.id);
    if (!error) {
      await recordAudit('USER_ROLE_CHANGED', 'profiles', target.id, { role: target.role }, { role: newRole });
      setProfiles((prev) => prev.map((p) => (p.id === target.id ? { ...p, role: newRole } : p)));
      setMsg({ type: 'ok', text: `Updated ${target.email} role to ${newRole}.` });
    }
  }

  const catNameById = (id: number) => categories.find((c) => c.id === id)?.name ?? `#${id}`;
  const sessNameById = (id: number) => sessions.find((s) => s.id === id)?.name ?? `#${id}`;
  const cotNameById = (id: number) => cottages.find((c) => c.id === id)?.name ?? `#${id}`;

  return (
    <div className="space-y-8">
      {msg && (
        <div
          className={`flex items-center justify-between border px-5 py-3.5 text-[13.5px] ${
            msg.type === 'ok'
              ? 'border-[#B8DDD5] bg-[#E6F3F0] text-[#14594C]'
              : 'border-[#E8BEBE] bg-[#FBEAEA] text-[#8B2C2C]'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="text-xs uppercase cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Admin Navigation Tabs */}
      <div className="no-print flex flex-wrap gap-2 border-b border-stone-line">
        {(
          [
            { id: 'reports', label: 'Reports & Revenue', icon: BarChart3 },
            { id: 'pricing', label: 'Pricing Rules Engine', icon: Tag },
            { id: 'inventory', label: 'Cottages & Add-Ons', icon: Home },
            { id: 'settings', label: 'Resort Settings & Safety', icon: Settings },
            { id: 'cms', label: 'Announcements & Inquiries', icon: Megaphone },
            { id: 'users_audit', label: 'Staff Roles & Audit Logs', icon: Shield },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 font-display text-[12.5px] font-semibold uppercase tracking-[0.14em] transition cursor-pointer ${
                tab === item.id
                  ? 'border-sand text-teal-deep'
                  : 'border-transparent text-teal-deep/60 hover:text-teal-deep'
              }`}
            >
              <Icon className="h-4 w-4 text-sand-dark" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ============================================================== */}
      {/* TAB 1: REPORTS & REVENUE ANALYTICS (Sec. 14)                   */}
      {/* ============================================================== */}
      {tab === 'reports' && (
        <div className="space-y-6">
          <div className="no-print flex flex-wrap items-center justify-between gap-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReportScope('all')}
                className={`border px-4 py-2 font-display text-[12px] font-semibold uppercase tracking-[0.14em] cursor-pointer ${
                  reportScope === 'all' ? 'border-sand bg-sand text-white' : 'border-stone-line bg-white'
                }`}
              >
                All Recorded Data
              </button>
              <button
                type="button"
                onClick={() => setReportScope('today')}
                className={`border px-4 py-2 font-display text-[12px] font-semibold uppercase tracking-[0.14em] cursor-pointer ${
                  reportScope === 'today' ? 'border-sand bg-sand text-white' : 'border-stone-line bg-white'
                }`}
              >
                Today ({today})
              </button>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={exportReportCSV} className="btn-outline-sand !py-2 !px-4 !text-[12px]">
                <Download className="h-4 w-4" /> Export CSV
              </button>
              <button type="button" onClick={() => window.print()} className="btn-sand !py-2 !px-4 !text-[12px]">
                <Printer className="h-4 w-4" /> Print Summary
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="border border-stone-line bg-white p-5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-teal-deep/60">Verified Collections</span>
              <p className="mt-1 font-display text-[28px] font-bold text-teal-deep">{formatPHP(totalRevenue)}</p>
            </div>
            <div className="border border-stone-line bg-white p-5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-teal-deep/60">Admission Revenue</span>
              <p className="mt-1 font-display text-[28px] font-bold text-teal-booking">{formatPHP(admissionRev)}</p>
            </div>
            <div className="border border-stone-line bg-white p-5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-teal-deep/60">Cottage Revenue</span>
              <p className="mt-1 font-display text-[28px] font-bold text-sand-dark">{formatPHP(cottageRev)}</p>
            </div>
            <div className="border border-stone-line bg-white p-5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-teal-deep/60">Add-On Revenue</span>
              <p className="mt-1 font-display text-[28px] font-bold text-teal-deep">{formatPHP(addonRev)}</p>
            </div>
            <div className="border border-stone-line bg-white p-5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-teal-deep/60">Guests Admitted</span>
              <p className="mt-1 font-display text-[28px] font-bold text-teal-deep">{totalGuestsServed}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 border border-stone-line bg-white p-6">
              <h3 className="font-display text-[19px] font-semibold uppercase tracking-[0.14em] mb-4">
                Collections by Payment Method
              </h3>
              <div className="space-y-3 text-[14px]">
                {Object.entries(methodTotals).map(([method, amt]) => (
                  <div key={method} className="flex justify-between border-b border-stone-line/60 pb-2">
                    <span className="uppercase">{method.replace('_', ' ')}</span>
                    <strong>{formatPHP(amt)}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 border border-stone-line bg-white p-6">
              <h3 className="font-display text-[19px] font-semibold uppercase tracking-[0.14em] mb-4">
                Cottage Utilization &amp; Revenue
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13.5px]">
                  <thead>
                    <tr className="border-b border-stone-line text-[11px] uppercase tracking-[0.14em] text-teal-deep/65">
                      <th className="py-2">Cottage</th>
                      <th className="py-2">Status</th>
                      <th className="py-2">Reservations</th>
                      <th className="py-2">Admitted Uses</th>
                      <th className="py-2 text-right">Cottage Rev.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-line/60">
                    {cottageStats.map((row) => (
                      <tr key={row.cottage.id}>
                        <td className="py-2.5 font-medium">
                          {row.cottage.name} ({row.cottage.code})
                        </td>
                        <td className="py-2.5">
                          <StatusBadge status={row.cottage.status} />
                        </td>
                        <td className="py-2.5">{row.reservationsCount}</td>
                        <td className="py-2.5">{row.visitsCount}</td>
                        <td className="py-2.5 text-right font-semibold">{formatPHP(row.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: CONFIGURABLE PRICING RULES ENGINE & LIVE SIMULATOR      */}
      {/* ============================================================== */}
      {tab === 'pricing' && (
        <div className="space-y-8">
          {/* Live Sample Transaction Previewer (Sec. 13.2) */}
          <div className="border border-teal-deep bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-sand-dark" />
              <h2 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em] text-teal-deep">
                Live Rate Rule Simulator (Test Any Date &amp; Group)
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
              <div>
                <label className="block text-[10.5px] uppercase tracking-[0.12em] text-teal-deep/65 mb-1">Date</label>
                <input type="date" value={simDate} onChange={(e) => setSimDate(e.target.value)} className="input-editorial" />
              </div>
              <div>
                <label className="block text-[10.5px] uppercase tracking-[0.12em] text-teal-deep/65 mb-1">Session</label>
                <select value={simSessionId} onChange={(e) => setSimSessionId(Number(e.target.value))} className="input-editorial">
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10.5px] uppercase tracking-[0.12em] text-teal-deep/65 mb-1">Cottage</label>
                <select
                  value={simCottageId ?? ''}
                  onChange={(e) => setSimCottageId(e.target.value ? Number(e.target.value) : null)}
                  className="input-editorial"
                >
                  <option value="">None</option>
                  {cottages.map((c) => (
                    <option key={c.id} value={c.id}>{c.code} · {c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10.5px] uppercase tracking-[0.12em] text-teal-deep/65 mb-1">Adults</label>
                <input type="number" min="0" value={simAdults} onChange={(e) => setSimAdults(Number(e.target.value) || 0)} className="input-editorial" />
              </div>
              <div>
                <label className="block text-[10.5px] uppercase tracking-[0.12em] text-teal-deep/65 mb-1">Children</label>
                <input type="number" min="0" value={simChildren} onChange={(e) => setSimChildren(Number(e.target.value) || 0)} className="input-editorial" />
              </div>
              <div>
                <label className="block text-[10.5px] uppercase tracking-[0.12em] text-teal-deep/65 mb-1">Seniors</label>
                <input type="number" min="0" value={simSeniors} onChange={(e) => setSimSeniors(Number(e.target.value) || 0)} className="input-editorial" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-stone-line pt-3 text-[14px]">
              <span>
                Applied Season: <strong className="text-teal-booking">{simPricing.seasonLabel}</strong> · Admission:{' '}
                <strong>{formatPHP(simPricing.admissionSubtotal)}</strong> · Cottage:{' '}
                <strong>{formatPHP(simPricing.cottageSubtotal)}</strong>
              </span>
              <span className="font-display text-[24px] font-bold text-teal-deep">
                Total: {formatPHP(simPricing.totalAmount)}
              </span>
            </div>
          </div>

          {/* Special Peak / Holiday / Closure Dates */}
          <div className="border border-stone-line bg-white p-6 space-y-4">
            <h3 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em]">
              Peak Season, Holidays &amp; Closure Calendar
            </h3>
            <form onSubmit={handleAddSpecialDate} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input type="date" required value={newSpecDate} onChange={(e) => setNewSpecDate(e.target.value)} className="input-editorial" />
              <input required value={newSpecLabel} onChange={(e) => setNewSpecLabel(e.target.value)} placeholder="Label (e.g. Summer Peak)" className="input-editorial" />
              <select value={newSpecType} onChange={(e) => setNewSpecType(e.target.value as 'peak' | 'holiday' | 'promo' | 'closed')} className="input-editorial">
                <option value="peak">Peak Season</option>
                <option value="holiday">Public Holiday</option>
                <option value="promo">Promo Date</option>
                <option value="closed">Resort Closed</option>
              </select>
              <button type="submit" disabled={busy} className="btn-sand !py-2">Add Special Date</button>
            </form>

            <div className="flex flex-wrap gap-2 pt-2">
              {specialDates.map((sd) => (
                <span key={sd.id} className="border border-stone-line bg-canvas/60 px-3 py-1.5 text-[12.5px]">
                  <strong>{sd.date_value}</strong> — {sd.label} ({sd.season_type.toUpperCase()})
                </span>
              ))}
            </div>
          </div>

          {/* Admission Rate Rules Editor */}
          <div className="border border-stone-line bg-white p-6">
            <h3 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em] mb-4">
              Admission Rate Rules (Editable PHP)
            </h3>
            <div className="max-h-[420px] overflow-y-auto">
              <table className="w-full min-w-[680px] text-left border-collapse text-[13.5px]">
                <thead className="sticky top-0 bg-canvas">
                  <tr className="border-b border-stone-line text-[11px] uppercase tracking-[0.14em] text-teal-deep/70">
                    <th className="p-3">Category</th>
                    <th className="p-3">Session</th>
                    <th className="p-3">Season</th>
                    <th className="p-3">Effective From</th>
                    <th className="p-3 text-right">Amount (PHP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-line/60">
                  {admissionRules.map((rule) => (
                    <tr key={rule.id}>
                      <td className="p-3 font-medium">{catNameById(rule.category_id)}</td>
                      <td className="p-3">{sessNameById(rule.session_id)}</td>
                      <td className="p-3 uppercase text-[12px]">{rule.season_type}</td>
                      <td className="p-3">{rule.effective_from}</td>
                      <td className="p-3 text-right">
                        <input
                          type="number"
                          step="1"
                          defaultValue={rule.amount}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val) && val >= 0 && val !== Number(rule.amount)) {
                              handleUpdateAdmissionRule(rule, val);
                            }
                          }}
                          className="input-editorial !w-28 text-right !py-1"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cottage Rate Rules Editor */}
          <div className="border border-stone-line bg-white p-6">
            <h3 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em] mb-4">
              Cottage Rate Rules (Editable PHP)
            </h3>
            <div className="max-h-[380px] overflow-y-auto">
              <table className="w-full min-w-[680px] text-left border-collapse text-[13.5px]">
                <thead className="sticky top-0 bg-canvas">
                  <tr className="border-b border-stone-line text-[11px] uppercase tracking-[0.14em] text-teal-deep/70">
                    <th className="p-3">Cottage</th>
                    <th className="p-3">Session</th>
                    <th className="p-3">Season</th>
                    <th className="p-3 text-right">Amount (PHP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-line/60">
                  {cottageRules.slice(0, 48).map((rule) => (
                    <tr key={rule.id}>
                      <td className="p-3 font-medium">{cotNameById(rule.cottage_id)}</td>
                      <td className="p-3">{sessNameById(rule.session_id)}</td>
                      <td className="p-3 uppercase text-[12px]">{rule.season_type}</td>
                      <td className="p-3 text-right">
                        <input
                          type="number"
                          step="50"
                          defaultValue={rule.amount}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val) && val >= 0 && val !== Number(rule.amount)) {
                              handleUpdateCottageRule(rule, val);
                            }
                          }}
                          className="input-editorial !w-28 text-right !py-1"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: COTTAGES & ADD-ONS INVENTORY                            */}
      {/* ============================================================== */}
      {tab === 'inventory' && (
        <div className="space-y-8">
          <div className="border border-stone-line bg-white p-6">
            <h3 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em] mb-4">
              Cottage Inventory &amp; Booking Eligibility
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-stone-line bg-canvas/60 text-[11px] uppercase tracking-[0.14em] text-teal-deep/70">
                    <th className="p-3">Code / Name</th>
                    <th className="p-3">Category &amp; Zone</th>
                    <th className="p-3">Max Cap</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Advance Booking</th>
                    <th className="p-3">Walk-In Eligible</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-line/60">
                  {cottages.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3 font-medium">
                        {c.code} · {c.name}
                      </td>
                      <td className="p-3">
                        {c.category} ({c.zone})
                      </td>
                      <td className="p-3">{c.max_capacity}</td>
                      <td className="p-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => handleToggleCottageEligibility(c, 'reservation_eligible')}
                          className="btn-outline-sand !px-3 !py-1 !text-[11px]"
                        >
                          {c.reservation_eligible ? 'Enabled' : 'Disabled'}
                        </button>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => handleToggleCottageEligibility(c, 'walkin_eligible')}
                          className="btn-outline-sand !px-3 !py-1 !text-[11px]"
                        >
                          {c.walkin_eligible ? 'Enabled' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border border-stone-line bg-white p-6 space-y-5">
            <h3 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em]">
              Pre-Checkout Add-Ons &amp; Experience Catalogue
            </h3>

            <form onSubmit={handleAddAddon} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
              <input required value={newAddonName} onChange={(e) => setNewAddonName(e.target.value)} placeholder="Add-on Name *" className="input-editorial sm:col-span-2" />
              <select value={newAddonCat} onChange={(e) => setNewAddonCat(e.target.value as Addon['category'])} className="input-editorial">
                <option value="dining">Dining &amp; Grill</option>
                <option value="spa_wellness">Spa &amp; Wellness</option>
                <option value="equipment">Equipment &amp; Linens</option>
                <option value="experience">Experience</option>
              </select>
              <input type="number" step="10" required value={newAddonPrice} onChange={(e) => setNewAddonPrice(e.target.value)} placeholder="Price PHP" className="input-editorial" />
              <button type="submit" disabled={busy} className="btn-sand !py-2">Add Item</button>
            </form>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {addons.map((a) => (
                <div key={a.id} className="border border-stone-line p-4 text-[13.5px]">
                  <span className="text-[10.5px] uppercase tracking-[0.14em] text-sand-dark">{a.category}</span>
                  <p className="font-medium text-teal-deep mt-0.5">{a.name}</p>
                  <p className="font-semibold text-teal-booking mt-1">
                    {formatPHP(Number(a.price))} ({a.pricing_mode.replace('_', ' ')})
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: RESORT SETTINGS, CAPACITY, WATER STATUS & POLICIES      */}
      {/* ============================================================== */}
      {tab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="border border-stone-line bg-white p-7 space-y-6">
          <h2 className="font-display text-[22px] font-semibold uppercase tracking-[0.14em]">
            Resort Operations, Water Status &amp; Capacity Rules
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Live Operating Status (Sec. 15.5)
              </label>
              <select
                value={settings.operating_status}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    operating_status: e.target.value as ResortSettings['operating_status'],
                  }))
                }
                className="input-editorial"
              >
                <option value="open">Open — Normal Spring Operations</option>
                <option value="restricted">Restricted Access — Water/Weather Advisory</option>
                <option value="closed">Temporarily Closed — Block Bookings</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Operating Hours Label
              </label>
              <input
                value={settings.operating_hours_label}
                onChange={(e) => setSettings((s) => ({ ...s, operating_hours_label: e.target.value }))}
                className="input-editorial"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Required Deposit (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={settings.deposit_percent}
                onChange={(e) => setSettings((s) => ({ ...s, deposit_percent: Number(e.target.value) }))}
                className="input-editorial"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
              Live Spring Water &amp; Weather Advisory (Displayed on Homepage)
            </label>
            <textarea
              rows={2}
              value={settings.water_condition_note}
              onChange={(e) => setSettings((s) => ({ ...s, water_condition_note: e.target.value }))}
              className="input-editorial"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Max Daily Capacity
              </label>
              <input
                type="number"
                value={settings.max_daily_capacity}
                onChange={(e) => setSettings((s) => ({ ...s, max_daily_capacity: Number(e.target.value) }))}
                className="input-editorial"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Max Pool Capacity
              </label>
              <input
                type="number"
                value={settings.max_pool_capacity}
                onChange={(e) => setSettings((s) => ({ ...s, max_pool_capacity: Number(e.target.value) }))}
                className="input-editorial"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Hold Expiry (mins)
              </label>
              <input
                type="number"
                value={settings.hold_expiry_minutes}
                onChange={(e) => setSettings((s) => ({ ...s, hold_expiry_minutes: Number(e.target.value) }))}
                className="input-editorial"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Cleaning Buffer (mins)
              </label>
              <input
                type="number"
                value={settings.turnover_buffer_minutes}
                onChange={(e) => setSettings((s) => ({ ...s, turnover_buffer_minutes: Number(e.target.value) }))}
                className="input-editorial"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                Cancellation Policy
              </label>
              <textarea
                rows={3}
                value={settings.policy_cancellation}
                onChange={(e) => setSettings((s) => ({ ...s, policy_cancellation: e.target.value }))}
                className="input-editorial"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-teal-deep/70 mb-1">
                No-Show Policy
              </label>
              <textarea
                rows={3}
                value={settings.policy_noshow}
                onChange={(e) => setSettings((s) => ({ ...s, policy_noshow: e.target.value }))}
                className="input-editorial"
              />
            </div>
          </div>

          <button type="submit" disabled={busy} className="btn-sand">
            {busy ? 'Saving...' : 'Save & Publish Resort Configuration'}
          </button>
        </form>
      )}

      {/* ============================================================== */}
      {/* TAB 5: WEBSITE ANNOUNCEMENTS & GUEST INQUIRIES                 */}
      {/* ============================================================== */}
      {tab === 'cms' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 border border-stone-line bg-white p-6 space-y-5">
            <h3 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em]">
              Publish Public Announcement
            </h3>
            <form onSubmit={handlePublishAnnouncement} className="space-y-3">
              <input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Announcement Title *" className="input-editorial" />
              <select value={annSeverity} onChange={(e) => setAnnSeverity(e.target.value as 'info' | 'advisory' | 'closure')} className="input-editorial">
                <option value="info">General Notice</option>
                <option value="advisory">Water / Weather Advisory</option>
                <option value="closure">Temporary Closure Notice</option>
              </select>
              <textarea required rows={3} value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder="Notice details..." className="input-editorial" />
              <button type="submit" disabled={busy} className="btn-sand w-full">Publish to Homepage</button>
            </form>

            <div className="border-t border-stone-line pt-4 space-y-2.5">
              {announcements.map((a) => (
                <div key={a.id} className="border border-stone-line/70 p-3 text-[13px]">
                  <strong className="block">{a.title}</strong>
                  <p className="text-teal-deep/75 mt-0.5">{a.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 border border-stone-line bg-white p-6 space-y-4">
            <h3 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em]">
              Public Contact Inquiries ({inquiries.length})
            </h3>
            <div className="space-y-3">
              {inquiries.length === 0 ? (
                <p className="text-teal-deep/60 text-center py-6">No inquiries submitted yet.</p>
              ) : (
                inquiries.map((inq) => (
                  <div key={inq.id} className="border border-stone-line p-4 space-y-2 text-[13.5px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{inq.subject}</strong>
                      <select
                        value={inq.status}
                        onChange={(e) => handleUpdateInquiryStatus(inq.id, e.target.value as InquiryRow['status'])}
                        className="input-editorial !w-auto !py-1 !text-[12px]"
                      >
                        <option value="new">New</option>
                        <option value="in_progress">In Progress</option>
                        <option value="answered">Answered</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                    <p className="text-teal-deep/80">{inq.message}</p>
                    <p className="text-[12px] text-teal-deep/60">
                      From: {inq.sender_name} ({inq.sender_email}
                      {inq.sender_phone ? ` · ${inq.sender_phone}` : ''}) · Prefers {inq.preferred_contact}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 6: STAFF ROLES & IMMUTABLE AUDIT LOGS                      */}
      {/* ============================================================== */}
      {tab === 'users_audit' && (
        <div className="space-y-8">
          <div className="border border-stone-line bg-white p-6">
            <h3 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em] mb-4">
              User Accounts &amp; Role-Based Access Control
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-stone-line bg-canvas/60 text-[11px] uppercase tracking-[0.14em] text-teal-deep/70">
                    <th className="p-3">Name</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Assigned Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-line/60">
                  {profiles.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3 font-medium">{p.full_name || '—'}</td>
                      <td className="p-3">{p.email}</td>
                      <td className="p-3">{p.phone || '—'}</td>
                      <td className="p-3">
                        <select
                          value={p.role}
                          onChange={(e) => handleUpdateUserRole(p, e.target.value as Profile['role'])}
                          className="input-editorial !w-44 !py-1 !text-[12.5px]"
                        >
                          <option value="guest">Guest / Customer</option>
                          <option value="staff">Reception &amp; Cashier Staff</option>
                          <option value="admin">Resort Manager / Admin</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border border-stone-line bg-white p-6">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="h-5 w-5 text-sand-dark" />
              <h3 className="font-display text-[20px] font-semibold uppercase tracking-[0.14em]">
                Immutable Audit Trail ({auditLogs.length} latest records)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left border-collapse text-[12.5px]">
                <thead>
                  <tr className="border-b border-stone-line bg-canvas/60 text-[10.5px] uppercase tracking-[0.14em] text-teal-deep/70">
                    <th className="p-3">Timestamp</th>
                    <th className="p-3">Actor</th>
                    <th className="p-3">Action</th>
                    <th className="p-3">Entity</th>
                    <th className="p-3">Reason / Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-line/60">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-teal-deep/60">
                        No audit events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="p-3 whitespace-nowrap">{new Date(log.created_at).toLocaleString()}</td>
                        <td className="p-3">
                          <span className="font-medium">{log.actor_email || 'System'}</span>
                          <span className="block text-[10.5px] uppercase text-teal-deep/55">{log.actor_role}</span>
                        </td>
                        <td className="p-3 font-mono text-[11.5px] text-teal-booking">{log.action}</td>
                        <td className="p-3">
                          {log.entity_type} #{log.entity_id}
                        </td>
                        <td className="p-3 text-teal-deep/80">
                          {log.reason || JSON.stringify(log.new_values ?? {})}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
