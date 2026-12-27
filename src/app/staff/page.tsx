import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { StaffPortalClient, type StaffTab } from '@/components/StaffPortalClient';
import type {
  CashierShift,
  Payment,
  Receipt,
  Reservation,
  Visit,
  WalkinSubmission,
} from '@/types/resort';

export const dynamic = 'force-dynamic';

const VALID_STAFF_TABS: StaffTab[] = ['overview', 'queue', 'reservations', 'occupancy', 'cashier'];

export default async function StaffPortalPage({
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
    redirect('/login?next=/staff');
  }

  if (profile.role !== 'staff' && profile.role !== 'admin') {
    return (
      <div className="min-h-screen bg-canvas text-teal-deep flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-xl rounded-2xl border border-stone-line bg-white p-10 text-center shadow-xs space-y-4">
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
      </div>
    );
  }

  const initialTab: StaffTab = VALID_STAFF_TABS.includes(rawTab as StaffTab)
    ? (rawTab as StaffTab)
    : 'overview';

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
      initialTab={initialTab}
    />
  );
}
