import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { StaffPortalClient } from '@/components/StaffPortalClient';
import type {
  CashierShift,
  Payment,
  Receipt,
  Reservation,
  Visit,
  WalkinSubmission,
} from '@/types/resort';

export const dynamic = 'force-dynamic';

export default async function StaffPortalPage() {
  const [{ userId, profile }, data] = await Promise.all([
    getCurrentUserProfile(),
    getPublicResortData(),
  ]);

  if (!userId || !profile) {
    redirect('/login?next=/staff');
  }

  if (profile.role !== 'staff' && profile.role !== 'admin') {
    return (
      <div className="min-h-screen bg-canvas text-teal-deep">
        <SiteHeader settings={data.settings} profile={profile} />
        <main className="mx-auto max-w-xl px-6 pt-[120px] pb-24 text-center">
          <div className="rounded-2xl border border-stone-line bg-white p-10 shadow-xs space-y-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
              Authorized Personnel Only
            </p>
            <h1 className="font-display text-[30px] font-semibold leading-tight text-teal-deep">
              Reception &amp; Cashier Access Required
            </h1>
            <p className="text-[14.5px] text-teal-deep/75">
              Your account ({profile.email}) is currently assigned the <strong>{profile.role}</strong>{' '}
              role. Ask a Resort Manager to grant Reception &amp; Cashier staff access.
            </p>
            <Link href="/portal" className="btn-sand mt-2">
              Return to Guest Portal
            </Link>
          </div>
        </main>
        <SiteFooter settings={data.settings} profile={profile} />
      </div>
    );
  }

  const supabase = await createClient();
  const [walkinsQ, resQ, visitsQ, payQ, recQ, shiftQ] = await Promise.all([
    supabase.from('walkin_submissions').select('*').order('created_at', { ascending: false }).limit(80),
    supabase.from('reservations').select('*').order('created_at', { ascending: false }).limit(80),
    supabase.from('visits').select('*').order('created_at', { ascending: false }).limit(80),
    supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(100),
    supabase.from('receipts').select('*').order('issued_at', { ascending: false }).limit(50),
    supabase
      .from('cashier_shifts')
      .select('*')
      .eq('staff_id', userId)
      .eq('status', 'open')
      .maybeSingle(),
  ]);

  return (
    <div className="min-h-screen bg-canvas text-teal-deep">
      <SiteHeader settings={data.settings} profile={profile} />

      <main className="pt-[76px] pb-20">
        <section className="border-b border-stone-line bg-teal-deep py-10 text-white">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-6 lg:px-10">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
                Combined Operational Console · Reception &amp; Cashier
              </p>
              <h1 className="mt-1 font-display text-[32px] font-semibold leading-tight">
                Front-Desk Operations Desk
              </h1>
            </div>
            <div className="text-right text-[13px] text-white/80">
              <p className="font-medium text-white">{profile.full_name || profile.email}</p>
              <p className="uppercase tracking-[0.1em] text-[11px] text-emerald-300">Role: {profile.role}</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1400px] px-6 py-8 lg:px-10">
          <StaffPortalClient
            settings={data.settings}
            staffProfile={profile}
            categories={data.categories}
            sessions={data.sessions}
            specialDates={data.specialDates}
            admissionRules={data.admissionRules}
            cottages={data.cottages}
            cottageRules={data.cottageRules}
            walkins={(walkinsQ.data ?? []) as WalkinSubmission[]}
            reservations={(resQ.data ?? []) as Reservation[]}
            visits={(visitsQ.data ?? []) as Visit[]}
            payments={(payQ.data ?? []) as Payment[]}
            receipts={(recQ.data ?? []) as Receipt[]}
            activeShift={(shiftQ.data as CashierShift | null) ?? null}
          />
        </section>
      </main>

      <SiteFooter settings={data.settings} profile={profile} />
    </div>
  );
}
