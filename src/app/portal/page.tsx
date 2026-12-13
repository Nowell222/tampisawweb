import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { GuestPortalClient } from '@/components/GuestPortalClient';
import type {
  NotificationItem,
  Payment,
  Receipt,
  Reservation,
  Visit,
  WalkinSubmission,
} from '@/types/resort';

export const dynamic = 'force-dynamic';

export default async function GuestPortalPage() {
  const [{ userId, profile }, data] = await Promise.all([
    getCurrentUserProfile(),
    getPublicResortData(),
  ]);

  if (!userId || !profile) {
    redirect('/login?next=/portal');
  }

  const supabase = await createClient();
  const [resQ, walkinQ, visitsQ, paymentsQ, receiptsQ, notifQ] = await Promise.all([
    supabase.from('reservations').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('walkin_submissions').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('visits').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('payments').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('receipts').select('*').order('issued_at', { ascending: false }),
    supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
  ]);

  return (
    <div className="min-h-screen bg-canvas text-teal-deep">
      <SiteHeader settings={data.settings} profile={profile} />

      <main className="pt-[114px] pb-20">
        <section className="border-b border-stone-line bg-teal-deep py-12 text-white">
          <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
            <p className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-sand">
              Guest Sanctuary Portal
            </p>
            <h1 className="mt-1.5 font-display text-[36px] font-bold uppercase tracking-[0.12em]">
              Welcome, {profile.full_name || profile.email}
            </h1>
            <p className="mt-2 text-[14.5px] text-white/80">
              View your advance cottage reservations, walk-in queue passes, payment acknowledgements,
              and live notifications.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-[1320px] px-6 py-10 lg:px-12">
          <GuestPortalClient
            settings={data.settings}
            profile={profile}
            reservations={(resQ.data ?? []) as Reservation[]}
            walkins={(walkinQ.data ?? []) as WalkinSubmission[]}
            visits={(visitsQ.data ?? []) as Visit[]}
            payments={(paymentsQ.data ?? []) as Payment[]}
            receipts={(receiptsQ.data ?? []) as Receipt[]}
            notifications={(notifQ.data ?? []) as NotificationItem[]}
            cottages={data.cottages}
            sessions={data.sessions}
          />
        </section>
      </main>

      <SiteFooter settings={data.settings} />
    </div>
  );
}
