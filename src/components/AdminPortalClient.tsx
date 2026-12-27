'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calculator,
  ClipboardList,
  Download,
  Droplets,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Home,
  LayoutDashboard,
  Megaphone,
  Printer,
  Settings,
  Shield,
  Tag,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  calculateResortPricing,
  formatManilaDateTime,
  formatPHP,
  getTodayManilaISO,
} from '@/lib/pricing';
import { buildCorporateCSV, buildOperationsReport } from '@/lib/report-export';
import { AdminReportPrintView } from '@/components/AdminReportPrintView';
import { StatusBadge } from '@/components/StatusBadge';
import {
  PortalAppShell,
  type PortalBottomNavItem,
  type PortalOperationsLink,
  type PortalSidebarItem,
} from '@/components/PortalAppShell';
import type {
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
  WalkinSubmission,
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
  announcements: Announcement[];
  inquiries: InquiryRow[];
  profiles: Profile[];
  reservations: Reservation[];
  walkins?: WalkinSubmission[];
  visits: Visit[];
  payments: Payment[];
  auditLogs: AuditLog[];
  initialTab?: AdminTab;
}

export type AdminTab =
  | 'overview'
  | 'reports'
  | 'pricing'
  | 'inventory'
  | 'settings'
  | 'cms'
  | 'users_audit';

const ADMIN_TAB_META: Record<AdminTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Manager Dashboard',
    subtitle: 'Resort performance, live capacity, and governance shortcuts',
  },
  reports: {
    title: 'Reports & Revenue',
    subtitle: 'Collections breakdown, cottage utilization, and CSV/print exports',
  },
  pricing: {
    title: 'Pricing Rules Engine',
    subtitle: 'Live rate simulator, peak calendar, admission and cottage rates',
  },
  inventory: {
    title: 'Cottage Inventory',
    subtitle: 'Manage cottage status, capacities, and advance/walk-in eligibility',
  },
  settings: {
    title: 'Settings & Safety',
    subtitle: 'Operating status, water advisory, capacity limits, and policies',
  },
  cms: {
    title: 'Notices & Inquiries',
    subtitle: 'Publish public announcements and respond to guest inquiries',
  },
  users_audit: {
    title: 'Staff & Audit Logs',
    subtitle: 'Assign user roles and review the immutable system audit trail',
  },
};

export function AdminPortalClient({
  adminProfile,
  settings: initialSettings,
  categories,
  sessions,
  specialDates: initialSpecialDates,
  admissionRules: initialAdmissionRules,
  cottages: initialCottages,
  cottageRules: initialCottageRules,
  announcements: initialAnnouncements,
  inquiries: initialInquiries,
  profiles: initialProfiles,
  reservations,
  walkins = [],
  visits,
  payments,
  auditLogs: initialAuditLogs,
  initialTab = 'overview',
}: AdminPortalClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>(initialTab);

  function selectTab(next: string) {
    const valid: AdminTab[] = [
      'overview',
      'reports',
      'pricing',
      'inventory',
      'settings',
      'cms',
      'users_audit',
    ];
    const target: AdminTab = valid.includes(next as AdminTab) ? (next as AdminTab) : 'overview';
    setTab(target);
    if (typeof window !== 'undefined') {
      const nextUrl = target === 'overview' ? '/admin' : `/admin?tab=${target}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }
  const [settings, setSettings] = useState(initialSettings);
  const [specialDates, setSpecialDates] = useState(initialSpecialDates);
  const [admissionRules, setAdmissionRules] = useState(initialAdmissionRules);
  const [cottages, setCottages] = useState(initialCottages);
  const [cottageRules, setCottageRules] = useState(initialCottageRules);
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

  // Report date range (deterministic initial timestamp prevents SSR/client hydration mismatch #418)
  const [reportScope, setReportScope] = useState<'all' | 'today'>('all');
  const [exportingExcel, setExportingExcel] = useState(false);
  const today = getTodayManilaISO();
  const [reportGeneratedAt, setReportGeneratedAt] = useState(
    () => initialSettings.updated_at || `${today}T00:00:00+08:00`
  );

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
  const scopedVisits = useMemo(
    () => (reportScope === 'today' ? visits.filter((v) => v.visit_date === today) : visits),
    [reportScope, visits, today]
  );
  const scopedReservations = useMemo(
    () =>
      reportScope === 'today'
        ? reservations.filter((r) => r.visit_date === today)
        : reservations,
    [reportScope, reservations, today]
  );
  const scopedPaidPayments = useMemo(
    () =>
      payments.filter((p) => {
        if (p.status !== 'paid') return false;
        if (reportScope === 'today') return p.created_at.slice(0, 10) === today;
        return true;
      }),
    [reportScope, payments, today]
  );

  const totalRevenue = scopedPaidPayments.reduce((s, p) => s + Number(p.amount), 0);
  const admissionRev = scopedVisits.reduce((s, v) => s + Number(v.admission_subtotal), 0);
  const cottageRev = scopedVisits.reduce((s, v) => s + Number(v.cottage_subtotal), 0);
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
      const cRes = scopedReservations.filter(
        (r) =>
          r.cottage_id === c.id &&
          ['confirmed', 'checked_in', 'completed'].includes(r.status)
      );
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
        categories,
        sessions,
        specialDates,
        admissionRules,
        cottages,
        cottageRules,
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
      settings.deposit_percent,
    ]
  );

  const reportData = useMemo(
    () =>
      buildOperationsReport({
        settings,
        adminProfile,
        scope: reportScope,
        today,
        cottages,
        sessions,
        reservations,
        visits,
        payments,
        generatedAtISO: reportGeneratedAt,
      }),
    [
      settings,
      adminProfile,
      reportScope,
      today,
      cottages,
      sessions,
      reservations,
      visits,
      payments,
      reportGeneratedAt,
    ]
  );

  function exportReportCSV() {
    const freshTimestamp = new Date().toISOString();
    setReportGeneratedAt(freshTimestamp);
    const freshReport = buildOperationsReport({
      settings,
      adminProfile,
      scope: reportScope,
      today,
      cottages,
      sessions,
      reservations,
      visits,
      payments,
      generatedAtISO: freshTimestamp,
    });
    const csv = buildCorporateCSV(settings, freshReport);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tampisaw-operations-report-${reportScope}-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function exportReportExcel() {
    setExportingExcel(true);
    setMsg(null);
    try {
      const response = await fetch(`/api/admin/reports/export?scope=${reportScope}`);
      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload.error || 'Failed to generate Excel workbook.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tampisaw-operations-report-${reportScope}-${today}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg({ type: 'ok', text: `Downloaded Excel report (tampisaw-operations-report-${reportScope}-${today}.xlsx).` });
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to export Excel report.',
      });
    } finally {
      setExportingExcel(false);
    }
  }

  function handlePrintReport() {
    setReportGeneratedAt(new Date().toISOString());
    requestAnimationFrame(() => {
      window.print();
    });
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

  // Executive Dashboard Metrics
  const firstName = (adminProfile.full_name || adminProfile.email || 'Manager').split(' ')[0];
  const newInquiriesCount = inquiries.filter((i) => i.status === 'new').length;
  const liveAdmittedVisits = visits.filter((v) => v.status === 'admitted');
  const liveAdmittedGuests = liveAdmittedVisits.reduce((sum, v) => sum + Number(v.total_guests), 0);
  const occupiedCottageIds = new Set(
    liveAdmittedVisits.map((v) => v.cottage_id).filter((id): id is number => id !== null)
  );
  const availableCottagesCount = cottages.filter(
    (c) => c.status === 'available' && !occupiedCottageIds.has(c.id)
  ).length;
  const waitingWalkinsCount = walkins.filter((w) =>
    ['submitted', 'waiting', 'called', 'verifying', 'awaiting_payment'].includes(w.status)
  ).length;
  const todayRevenue = payments
    .filter((p) => p.status === 'paid' && p.created_at.slice(0, 10) === today)
    .reduce((s, p) => s + Number(p.amount), 0);
  const todayPaidCount = payments.filter(
    (p) => p.status === 'paid' && p.created_at.slice(0, 10) === today
  ).length;
  const todayGuestsServed = visits
    .filter((v) => v.visit_date === today)
    .reduce((s, v) => s + Number(v.total_guests), 0);
  const activeReservationsCount = reservations.filter((r) =>
    ['pending_payment', 'payment_verification', 'confirmed', 'checked_in'].includes(r.status)
  ).length;
  const pendingProofsCount = payments.filter((p) => p.status === 'for_verification').length;
  const allAdmissionRev = visits.reduce((s, v) => s + Number(v.admission_subtotal), 0);
  const allCottageRev = visits.reduce((s, v) => s + Number(v.cottage_subtotal), 0);
  const combinedSplitTotal = allAdmissionRev + allCottageRev;
  const admissionSharePct =
    combinedSplitTotal > 0 ? Math.round((allAdmissionRev / combinedSplitTotal) * 100) : 0;
  const cottageSharePct =
    combinedSplitTotal > 0 ? 100 - admissionSharePct : 0;

  const isRatesGroup = tab === 'pricing' || tab === 'inventory';
  const isResortGroup = tab === 'settings' || tab === 'cms';
  const meta = ADMIN_TAB_META[tab];

  const sidebarItems: PortalSidebarItem[] = [
    { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'reports', label: 'Reports & Revenue', icon: BarChart3 },
    { key: 'pricing', label: 'Pricing Rules', icon: Tag },
    { key: 'inventory', label: 'Cottage Inventory', icon: Home },
    { key: 'settings', label: 'Settings & Safety', icon: Settings },
    { key: 'cms', label: 'Notices & Inquiries', icon: Megaphone, badge: newInquiriesCount },
    { key: 'users_audit', label: 'Staff & Audit Logs', icon: Shield },
  ];

  const bottomNavItems: PortalBottomNavItem[] = [
    { key: 'overview', label: 'Home', icon: LayoutDashboard, activeKeys: ['overview'] },
    { key: 'reports', label: 'Reports', icon: BarChart3, activeKeys: ['reports'] },
    { key: 'pricing', label: 'Rates', icon: Tag, activeKeys: ['pricing', 'inventory'] },
    {
      key: 'settings',
      label: 'Resort',
      icon: Settings,
      activeKeys: ['settings', 'cms'],
      dot: newInquiriesCount > 0,
    },
    { key: 'users_audit', label: 'Team', icon: Shield, activeKeys: ['users_audit'] },
  ];

  const operationsLinks: PortalOperationsLink[] = [
    { label: 'Reception Desk', href: '/staff', icon: ClipboardList, highlight: true },
    { label: 'Public Website', href: '/?preview=1', icon: ExternalLink },
  ];

  return (
    <PortalAppShell
      settings={settings}
      profile={adminProfile}
      roleBadge="Resort Manager"
      title={meta.title}
      subtitle={meta.subtitle}
      sidebarItems={sidebarItems}
      bottomNavItems={bottomNavItems}
      operationsLinks={operationsLinks}
      activeKey={tab}
      onSelectKey={selectTab}
      headerAction={
        tab === 'reports' ? (
          <button
            type="button"
            disabled={exportingExcel}
            onClick={exportReportExcel}
            className="btn-sand !py-2 !px-3.5 !text-[12px]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {exportingExcel ? 'Exporting...' : 'Export Excel'}
            </span>
          </button>
        ) : (
          <Link
            href="/staff"
            className="hidden lg:inline-flex btn-outline-sand !py-2 !px-4 !text-[12.5px]"
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>Reception Desk</span>
          </Link>
        )
      }
    >
      <div className="space-y-6">
        {/* Contextual 2-segment sub-tabs on Mobile ONLY inside Rates or Resort */}
        {isRatesGroup && (
          <div className="no-print lg:hidden grid grid-cols-2 gap-1 rounded-2xl border border-stone-line bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => selectTab('pricing')}
              className={`rounded-xl py-2 text-[12.5px] font-semibold transition cursor-pointer ${
                tab === 'pricing'
                  ? 'bg-teal-deep text-white shadow-xs'
                  : 'text-teal-deep/65 hover:bg-cream'
              }`}
            >
              Pricing Rules
            </button>
            <button
              type="button"
              onClick={() => selectTab('inventory')}
              className={`rounded-xl py-2 text-[12.5px] font-semibold transition cursor-pointer ${
                tab === 'inventory'
                  ? 'bg-teal-deep text-white shadow-xs'
                  : 'text-teal-deep/65 hover:bg-cream'
              }`}
            >
              Cottages
            </button>
          </div>
        )}

        {isResortGroup && (
          <div className="no-print lg:hidden grid grid-cols-2 gap-1 rounded-2xl border border-stone-line bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => selectTab('settings')}
              className={`rounded-xl py-2 text-[12.5px] font-semibold transition cursor-pointer ${
                tab === 'settings'
                  ? 'bg-teal-deep text-white shadow-xs'
                  : 'text-teal-deep/65 hover:bg-cream'
              }`}
            >
              Settings &amp; Safety
            </button>
            <button
              type="button"
              onClick={() => selectTab('cms')}
              className={`rounded-xl py-2 text-[12.5px] font-semibold transition cursor-pointer ${
                tab === 'cms'
                  ? 'bg-teal-deep text-white shadow-xs'
                  : 'text-teal-deep/65 hover:bg-cream'
              }`}
            >
              {newInquiriesCount > 0 ? `Notices & Inbox (${newInquiriesCount})` : 'Notices & Inbox'}
            </button>
          </div>
        )}

        {msg && (
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13.5px] ${
              msg.type === 'ok'
                ? 'border-[#B8DDD5] bg-[#E6F3F0] text-[#14594C]'
                : 'border-[#E8BEBE] bg-[#FBEAEA] text-[#8B2C2C]'
            }`}
          >
            <span>{msg.text}</span>
            <button
              type="button"
              onClick={() => setMsg(null)}
              className="text-xs font-semibold uppercase shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 0: EXECUTIVE MANAGER DASHBOARD                             */}
        {/* ============================================================== */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {/* 1. Photo-Backed Executive Hero Card */}
            <div className="relative overflow-hidden rounded-3xl bg-teal-deep text-white shadow-md">
              <Image
                src="/images/spring-pool.jpg"
                alt={settings.resort_name}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 1080px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#102420]/94 via-[#16302B]/65 to-[#16302B]/28" />

              <div className="relative z-10 flex min-h-[250px] flex-col justify-between gap-6 p-5 sm:p-7">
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
                    <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-white/85">
                      {settings.water_condition_note || settings.tagline}
                    </p>
                  </div>

                  {/* Integrated Live Operations Snapshot Strip */}
                  <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/15 bg-[#102420]/55 p-4 backdrop-blur-md lg:grid-cols-4 lg:items-center">
                    <div>
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-emerald-200">
                        Today&apos;s Collections
                      </p>
                      <p className="mt-0.5 font-display text-[22px] font-semibold text-white">
                        {formatPHP(todayRevenue)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-emerald-200">
                        Live Inside
                      </p>
                      <p className="mt-0.5 font-display text-[22px] font-semibold text-white">
                        {liveAdmittedGuests}
                        <span className="text-[13px] font-normal text-white/70">
                          /{settings.max_pool_capacity}
                        </span>
                      </p>
                    </div>

                    <div>
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-emerald-200">
                        Available Cottages
                      </p>
                      <p className="mt-0.5 font-display text-[22px] font-semibold text-white">
                        {availableCottagesCount}
                        <span className="text-[13px] font-normal text-white/70">
                          /{cottages.length}
                        </span>
                      </p>
                      {occupiedCottageIds.size > 0 && (
                        <p className="text-[10.5px] text-emerald-200/80">
                          {occupiedCottageIds.size} occupied now
                        </p>
                      )}
                    </div>

                    <div className="flex lg:justify-end">
                      <button
                        type="button"
                        onClick={() => selectTab('settings')}
                        className="btn-sand w-full lg:w-auto !py-2 !px-4 !text-[12.5px]"
                      >
                        Update Status
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. 4 Executive KPI Cards */}
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => selectTab('reports')}
                className="rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-teal-booking transition cursor-pointer"
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
                  Total Collections
                </span>
                <p className="mt-1 font-display text-[24px] sm:text-[26px] font-semibold text-teal-deep truncate">
                  {formatPHP(totalRevenue)}
                </p>
                <p className="text-[12px] text-teal-deep/60">
                  {todayPaidCount} payment{todayPaidCount === 1 ? '' : 's'} today
                </p>
              </button>

              <Link
                href={waitingWalkinsCount > 0 && pendingProofsCount === 0 ? '/staff?tab=queue' : '/staff?tab=reservations'}
                className="rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-teal-booking transition"
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
                  Bookings &amp; Queue
                </span>
                <p className="mt-1 font-display text-[28px] font-semibold text-teal-booking">
                  {activeReservationsCount}
                  {waitingWalkinsCount > 0 && (
                    <span className="ml-1.5 text-[14px] font-semibold text-sand">
                      +{waitingWalkinsCount} queue
                    </span>
                  )}
                </p>
                <p className="text-[12px] text-teal-deep/60">
                  {pendingProofsCount} proof{pendingProofsCount === 1 ? '' : 's'} · {waitingWalkinsCount} walk-in{waitingWalkinsCount === 1 ? '' : 's'} waiting
                </p>
              </Link>

              <div className="rounded-2xl border border-stone-line bg-white p-4 shadow-xs">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
                  Guests Served
                </span>
                <p className="mt-1 font-display text-[28px] font-semibold text-teal-deep">
                  {totalGuestsServed}
                </p>
                <p className="text-[12px] text-teal-deep/60">{todayGuestsServed} today</p>
              </div>

              <button
                type="button"
                onClick={() => selectTab('cms')}
                className="rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-sand transition cursor-pointer"
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">
                  Guest Inquiries
                </span>
                <p className="mt-1 font-display text-[28px] font-semibold text-sand">
                  {newInquiriesCount}
                  <span className="text-[14px] font-normal text-teal-deep/55">
                    /{inquiries.length}
                  </span>
                </p>
                <p className="text-[12px] text-teal-deep/60">New awaiting reply</p>
              </button>
            </div>

            {/* 3. Quick Management Grid */}
            <div>
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-deep/60">
                Quick Management
              </p>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => selectTab('pricing')}
                  className="flex flex-col gap-2 rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-sand transition cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sand/12 text-sand">
                    <Calculator className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-semibold text-[14px] text-teal-deep">Rate Simulator</span>
                  <span className="text-[12px] text-teal-deep/60">Admission &amp; peak rules</span>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('inventory')}
                  className="flex flex-col gap-2 rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-teal-booking transition cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F3F0] text-[#14594C]">
                    <Home className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-semibold text-[14px] text-teal-deep">Cottage Rules</span>
                  <span className="text-[12px] text-teal-deep/60">
                    {cottages.length} cottages managed
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('cms')}
                  className="flex flex-col gap-2 rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-teal-booking transition cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-booking/12 text-teal-booking">
                    <Megaphone className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-semibold text-[14px] text-teal-deep">Publish Notice</span>
                  <span className="text-[12px] text-teal-deep/60">
                    {announcements.length} active notices
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('users_audit')}
                  className="flex flex-col gap-2 rounded-2xl border border-stone-line bg-white p-4 text-left shadow-xs hover:border-teal-deep transition cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cream text-teal-deep">
                    <Users className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-semibold text-[14px] text-teal-deep">Roles &amp; Audit</span>
                  <span className="text-[12px] text-teal-deep/60">
                    {profiles.length} accounts tracked
                  </span>
                </button>
              </div>
            </div>

            {/* 4. Two-Column Analytics & Activity Preview */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-5 rounded-2xl border border-stone-line bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-[20px] font-semibold text-teal-deep">
                    Revenue Split &amp; Mix
                  </h3>
                  <button
                    type="button"
                    onClick={() => selectTab('reports')}
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-sand-dark hover:underline cursor-pointer"
                  >
                    Full Reports <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-[13px] mb-1">
                      <span className="text-teal-deep/75">Admission Revenue</span>
                      <strong>
                        {formatPHP(allAdmissionRev)} ({admissionSharePct}%)
                      </strong>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
                      <div
                        className="h-full rounded-full bg-teal-booking"
                        style={{ width: `${admissionSharePct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[13px] mb-1">
                      <span className="text-teal-deep/75">Cottage Revenue</span>
                      <strong>
                        {formatPHP(allCottageRev)} ({cottageSharePct}%)
                      </strong>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
                      <div
                        className="h-full rounded-full bg-sand"
                        style={{ width: `${cottageSharePct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-stone-line/70 pt-3 grid grid-cols-2 gap-2 text-[12.5px]">
                  {Object.entries(methodTotals).map(([method, amt]) => (
                    <div key={method} className="rounded-xl bg-canvas/65 px-3 py-2">
                      <span className="block text-[10.5px] font-semibold uppercase text-teal-deep/60">
                        {method.replace('_', ' ')}
                      </span>
                      <strong className="text-teal-deep">{formatPHP(amt)}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-stone-line bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-[20px] font-semibold text-teal-deep">
                    Recent Audit Activity
                  </h3>
                  <button
                    type="button"
                    onClick={() => selectTab('users_audit')}
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-sand-dark hover:underline cursor-pointer"
                  >
                    Audit Trail <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {auditLogs.length === 0 ? (
                  <p className="rounded-xl bg-canvas/70 py-8 text-center text-[13.5px] text-teal-deep/60">
                    No audit activity recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-stone-line/70">
                    {auditLogs.slice(0, 4).map((log) => (
                      <div key={log.id} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <span className="font-mono text-[11.5px] font-semibold text-teal-booking">
                            {log.action}
                          </span>
                          <p className="text-[13px] text-teal-deep/80 truncate">
                            {log.actor_email || 'System'} · {log.entity_type} #{log.entity_id}
                          </p>
                        </div>
                        <span className="text-[11.5px] text-teal-deep/55 whitespace-nowrap shrink-0">
                          {formatManilaDateTime(log.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      {/* ============================================================== */}
      {/* TAB 1: REPORTS & REVENUE ANALYTICS (Sec. 14)                   */}
      {/* ============================================================== */}
      {tab === 'reports' && (
        <>
          <div className="no-print space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex gap-1 rounded-full border border-stone-line bg-white p-1">
              <button
                type="button"
                onClick={() => setReportScope('all')}
                className={`rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition cursor-pointer ${
                  reportScope === 'all' ? 'bg-sand text-white shadow-xs' : 'text-teal-deep/70 hover:text-teal-deep'
                }`}
              >
                All Recorded Data
              </button>
              <button
                type="button"
                onClick={() => setReportScope('today')}
                className={`rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition cursor-pointer ${
                  reportScope === 'today' ? 'bg-sand text-white shadow-xs' : 'text-teal-deep/70 hover:text-teal-deep'
                }`}
              >
                Today ({today})
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={exportingExcel}
                onClick={exportReportExcel}
                className="btn-teal !py-2 !px-4 !text-[12px]"
              >
                <FileSpreadsheet className="h-4 w-4" />
                {exportingExcel ? 'Generating...' : 'Export Excel (.xlsx)'}
              </button>
              <button type="button" onClick={exportReportCSV} className="btn-outline-sand !py-2 !px-4 !text-[12px]">
                <Download className="h-4 w-4" /> Export CSV
              </button>
              <button type="button" onClick={handlePrintReport} className="btn-sand !py-2 !px-4 !text-[12px]">
                <Printer className="h-4 w-4" /> Print / Save PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">Verified Collections</span>
              <p className="mt-1 font-display text-[28px] font-semibold text-teal-deep">{formatPHP(totalRevenue)}</p>
            </div>
            <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">Admission Revenue</span>
              <p className="mt-1 font-display text-[28px] font-semibold text-teal-booking">{formatPHP(admissionRev)}</p>
            </div>
            <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">Cottage Revenue</span>
              <p className="mt-1 font-display text-[28px] font-semibold text-sand">{formatPHP(cottageRev)}</p>
            </div>
            <div className="rounded-2xl border border-stone-line bg-white p-5 shadow-xs">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-teal-deep/60">Guests Admitted</span>
              <p className="mt-1 font-display text-[28px] font-semibold text-teal-deep">{totalGuestsServed}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-2xl border border-stone-line bg-white p-6 shadow-xs">
              <h3 className="font-display text-[20px] font-semibold mb-4">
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

            <div className="lg:col-span-7 rounded-2xl border border-stone-line bg-white p-5 sm:p-6 shadow-xs">
              <h3 className="font-display text-[20px] font-semibold mb-4">
                Cottage Utilization &amp; Revenue
              </h3>
              {/* Mobile Stacked Cottage Stats */}
              <div className="md:hidden space-y-2.5">
                {cottageStats.map((row) => (
                  <div
                    key={row.cottage.id}
                    className="rounded-xl border border-stone-line/80 bg-canvas/45 p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-[14px] text-teal-deep">
                        {row.cottage.name} ({row.cottage.code})
                      </p>
                      <StatusBadge
                        status={
                          occupiedCottageIds.has(row.cottage.id)
                            ? 'occupied'
                            : row.cottage.status
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between text-[12.5px] text-teal-deep/75">
                      <span>
                        {row.reservationsCount} res · {row.visitsCount} uses
                      </span>
                      <strong className="text-teal-deep">{formatPHP(row.revenue)}</strong>
                    </div>
                  </div>
                ))}
              </div>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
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
                          <StatusBadge
                        status={
                          occupiedCottageIds.has(row.cottage.id)
                            ? 'occupied'
                            : row.cottage.status
                        }
                      />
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

          <AdminReportPrintView settings={settings} report={reportData} />
        </>
      )}

      {/* ============================================================== */}
      {/* TAB 2: CONFIGURABLE PRICING RULES ENGINE & LIVE SIMULATOR      */}
      {/* ============================================================== */}
      {tab === 'pricing' && (
        <div className="space-y-8">
          {/* Live Sample Transaction Previewer (Sec. 13.2) */}
          <div className="rounded-2xl border border-teal-deep bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-teal-booking" />
              <h2 className="font-display text-[21px] font-semibold text-teal-deep">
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
          <div className="rounded-2xl border border-stone-line bg-white p-6 shadow-xs space-y-4">
            <h3 className="font-display text-[21px] font-semibold">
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
                <span key={sd.id} className="rounded-full border border-stone-line bg-canvas/70 px-3 py-1 text-[12.5px]">
                  <strong>{sd.date_value}</strong> — {sd.label} ({sd.season_type.toUpperCase()})
                </span>
              ))}
            </div>
          </div>

          {/* Admission Rate Rules Editor */}
          <div className="rounded-2xl border border-stone-line bg-white p-6 shadow-xs">
            <h3 className="font-display text-[21px] font-semibold mb-4">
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
          <div className="rounded-2xl border border-stone-line bg-white p-6 shadow-xs">
            <h3 className="font-display text-[21px] font-semibold mb-4">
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
      {/* TAB 3: COTTAGE INVENTORY                                       */}
      {/* ============================================================== */}
      {tab === 'inventory' && (
        <div className="space-y-8">
          <div className="rounded-2xl border border-stone-line bg-white p-5 sm:p-6 shadow-xs">
            <h3 className="font-display text-[21px] font-semibold mb-4">
              Cottage Inventory &amp; Booking Eligibility
            </h3>
            {/* Mobile Stacked Cottage Cards */}
            <div className="md:hidden space-y-3">
              {cottages.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-stone-line/80 bg-canvas/45 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-sand-dark">
                        {c.code} · {c.zone}
                      </p>
                      <p className="font-display text-[18px] font-semibold text-teal-deep">
                        {c.name}
                      </p>
                      <p className="text-[12.5px] text-teal-deep/70">
                        {c.category} · Max {c.max_capacity} guests
                      </p>
                    </div>
                    <StatusBadge
                      status={occupiedCottageIds.has(c.id) ? 'occupied' : c.status}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleCottageEligibility(c, 'reservation_eligible')}
                      className="btn-outline-sand !px-3 !py-2 !text-[11.5px]"
                    >
                      Advance: {c.reservation_eligible ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleCottageEligibility(c, 'walkin_eligible')}
                      className="btn-outline-sand !px-3 !py-2 !text-[11.5px]"
                    >
                      Walk-In: {c.walkin_eligible ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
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
                        <StatusBadge
                          status={occupiedCottageIds.has(c.id) ? 'occupied' : c.status}
                        />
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
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: RESORT SETTINGS, CAPACITY, WATER STATUS & POLICIES      */}
      {/* ============================================================== */}
      {tab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="rounded-2xl border border-stone-line bg-white p-7 shadow-xs space-y-6">
          <h2 className="font-display text-[22px] font-semibold">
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
          <div className="lg:col-span-5 rounded-2xl border border-stone-line bg-white p-6 shadow-xs space-y-5">
            <h3 className="font-display text-[20px] font-semibold">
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

          <div className="lg:col-span-7 rounded-2xl border border-stone-line bg-white p-6 shadow-xs space-y-4">
            <h3 className="font-display text-[20px] font-semibold">
              Public Contact Inquiries ({inquiries.length})
            </h3>
            <div className="space-y-3">
              {inquiries.length === 0 ? (
                <p className="text-teal-deep/60 text-center py-6">No inquiries submitted yet.</p>
              ) : (
                inquiries.map((inq) => (
                  <div key={inq.id} className="rounded-xl border border-stone-line p-4 space-y-2 text-[13.5px]">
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
        <div className="space-y-6">
          <div className="rounded-2xl border border-stone-line bg-white p-5 sm:p-6 shadow-xs">
            <h3 className="font-display text-[20px] font-semibold mb-4">
              User Accounts &amp; Role-Based Access Control
            </h3>
            {/* Mobile Stacked User Cards */}
            <div className="md:hidden space-y-3">
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-stone-line/80 bg-canvas/45 p-4 space-y-2.5"
                >
                  <div>
                    <p className="font-semibold text-[14.5px] text-teal-deep">
                      {p.full_name || '—'}
                    </p>
                    <p className="text-[12.5px] text-teal-deep/75 break-all">{p.email}</p>
                    {p.phone && <p className="text-[12px] text-teal-deep/60">{p.phone}</p>}
                  </div>
                  <select
                    value={p.role}
                    onChange={(e) => handleUpdateUserRole(p, e.target.value as Profile['role'])}
                    className="input-editorial w-full !py-2 !text-[13px]"
                  >
                    <option value="guest">Guest / Customer</option>
                    <option value="staff">Reception &amp; Cashier Staff</option>
                    <option value="admin">Resort Manager / Admin</option>
                  </select>
                </div>
              ))}
            </div>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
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

          <div className="rounded-2xl border border-stone-line bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="h-5 w-5 text-teal-booking" />
              <h3 className="font-display text-[20px] font-semibold">
                Immutable Audit Trail ({auditLogs.length} latest records)
              </h3>
            </div>
            {/* Mobile Stacked Audit Cards */}
            <div className="md:hidden space-y-2.5">
              {auditLogs.length === 0 ? (
                <p className="py-6 text-center text-teal-deep/60 text-[13.5px]">
                  No audit events recorded yet.
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-stone-line/80 bg-canvas/45 p-3.5 space-y-1 text-[12.5px]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-teal-booking break-all">
                        {log.action}
                      </span>
                      <span className="text-[10.5px] uppercase text-teal-deep/55 shrink-0">
                        {log.actor_role}
                      </span>
                    </div>
                    <p className="text-teal-deep font-medium">
                      {log.actor_email || 'System'} · {log.entity_type} #{log.entity_id}
                    </p>
                    <p className="text-teal-deep/75 break-words">
                      {log.reason || JSON.stringify(log.new_values ?? {})}
                    </p>
                    <p className="text-[11px] text-teal-deep/55">
                      {formatManilaDateTime(log.created_at)}
                    </p>
                  </div>
                ))
              )}
            </div>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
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
                        <td className="p-3 whitespace-nowrap">{formatManilaDateTime(log.created_at)}</td>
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
    </PortalAppShell>
  );
}
