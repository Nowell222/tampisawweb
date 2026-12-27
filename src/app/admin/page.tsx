import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { AdminPortalClient } from '@/components/AdminPortalClient';
import type { AuditLog, Payment, Profile, Reservation, Visit } from '@/types/resort';

export const dynamic = 'force-dynamic';

export default async function AdminPortalPage() {
  const [{ userId, profile }, data] = await Promise.all([
    getCurrentUserProfile(),
    getPublicResortData(),
  ]);

  if (!userId || !profile) {
    redirect('/login?next=/admin');
  }

  // Strict server-side Admin RBAC (Acceptance Test #17)
  if (profile.role !== 'admin') {
    return (
      <div className="min-h-screen bg-canvas text-teal-deep">
        <SiteHeader settings={data.settings} profile={profile} />
        <main className="mx-auto max-w-xl px-6 pt-[120px] pb-24 text-center">
          <div className="rounded-2xl border border-stone-line bg-white p-10 shadow-xs space-y-4">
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
            <div className="flex justify-center gap-3 pt-2">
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
        </main>
        <SiteFooter settings={data.settings} profile={profile} />
      </div>
    );
  }

  const supabase = await createClient();
  const [inquiriesQ, profilesQ, resQ, visitsQ, payQ, auditQ] = await Promise.all([
    supabase.from('inquiries').select('*').order('created_at', { ascending: false }).limit(50),
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    supabase.from('reservations').select('*').order('created_at', { ascending: false }).limit(200),
    supabase.from('visits').select('*').order('created_at', { ascending: false }).limit(200),
    supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(250),
    supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
  ]);

  return (
    <div className="min-h-screen bg-canvas text-teal-deep">
      <SiteHeader settings={data.settings} profile={profile} />

      <main className="pt-[76px] pb-20">
        <section className="no-print border-b border-stone-line bg-teal-deep py-10 text-white">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-6 lg:px-10">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
                Resort Administration &amp; Governance
              </p>
              <h1 className="mt-1 font-display text-[32px] font-semibold leading-tight">
                Manager Configuration &amp; Analytics
              </h1>
            </div>
            <div className="text-right text-[13px] text-white/80">
              <p className="font-medium text-white">{profile.full_name || profile.email}</p>
              <p className="uppercase tracking-[0.1em] text-[11px] text-emerald-300">Role: Manager / Admin</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1400px] px-6 py-8 lg:px-10">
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
            visits={(visitsQ.data ?? []) as Visit[]}
            payments={(payQ.data ?? []) as Payment[]}
            auditLogs={(auditQ.data ?? []) as AuditLog[]}
          />
        </section>
      </main>

      <SiteFooter settings={data.settings} profile={profile} />
    </div>
  );
}
