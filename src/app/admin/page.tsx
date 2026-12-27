import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { AdminPortalClient, type AdminTab } from '@/components/AdminPortalClient';
import type {
  AuditLog,
  Payment,
  Profile,
  Reservation,
  Visit,
  WalkinSubmission,
} from '@/types/resort';

export const dynamic = 'force-dynamic';

const VALID_ADMIN_TABS: AdminTab[] = [
  'overview',
  'reports',
  'pricing',
  'inventory',
  'settings',
  'cms',
  'users_audit',
];

export default async function AdminPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ tab: rawTab }, { userId, profile }, data] = await Promise.all([
    searchParams,
    getCurrentUserProfile(),
    getPublicResortData(),
  ]);

  if (!userId || !profile) {
    redirect('/login?next=/admin');
  }

  // Strict server-side Admin RBAC (Acceptance Test #17)
  if (profile.role !== 'admin') {
    return (
      <div className="min-h-screen bg-canvas text-teal-deep flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-xl rounded-2xl border border-stone-line bg-white p-10 text-center shadow-xs space-y-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
            Administrator Access Only
          </p>
          <h1 className="font-display text-[30px] font-semibold leading-tight text-teal-deep">
            Manager Permissions Required
          </h1>
          <p className="text-[14.5px] text-teal-deep/75">
            Global pricing rules, operating settings, staff permissions, and audit logs are
            restricted strictly to Resort Manager / Admin accounts. Your current role is{' '}
            <strong className="uppercase">{profile.role}</strong>.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {profile.role === 'staff' && (
              <Link href="/staff" className="btn-sand">
                Go to Reception Desk
              </Link>
            )}
            <Link href="/portal" className="btn-outline-sand">
              Go to Guest Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const initialTab: AdminTab = VALID_ADMIN_TABS.includes(rawTab as AdminTab)
    ? (rawTab as AdminTab)
    : 'overview';

  const supabase = await createClient();
  const [inquiriesQ, profilesQ, resQ, walkinsQ, visitsQ, payQ, auditQ] = await Promise.all([
    supabase.from('inquiries').select('*').order('created_at', { ascending: false }).limit(50),
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    supabase.from('reservations').select('*').order('created_at', { ascending: false }).limit(200),
    supabase.from('walkin_submissions').select('*').order('created_at', { ascending: false }).limit(80),
    supabase.from('visits').select('*').order('created_at', { ascending: false }).limit(200),
    supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(250),
    supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
  ]);

  return (
    <AdminPortalClient
      adminProfile={profile}
      settings={data.settings}
      categories={data.categories}
      sessions={data.sessions}
      specialDates={data.specialDates}
      admissionRules={data.admissionRules}
      cottages={data.cottages}
      cottageRules={data.cottageRules}
      announcements={data.announcements}
      inquiries={(inquiriesQ.data ?? []) as never[]}
      profiles={(profilesQ.data ?? []) as Profile[]}
      reservations={(resQ.data ?? []) as Reservation[]}
      walkins={(walkinsQ.data ?? []) as WalkinSubmission[]}
      visits={(visitsQ.data ?? []) as Visit[]}
      payments={(payQ.data ?? []) as Payment[]}
      auditLogs={(auditQ.data ?? []) as AuditLog[]}
      initialTab={initialTab}
    />
  );
}
