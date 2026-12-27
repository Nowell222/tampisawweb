import {
  getCurrentUserProfile,
  getPublicResortData,
  getUserUnreadNotificationCount,
} from '@/lib/resort-data';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { CustomerAppShell } from '@/components/CustomerAppShell';
import { ReservationFlowClient } from '@/components/ReservationFlowClient';

export const dynamic = 'force-dynamic';

export default async function ReservePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [params, data, { userId, profile }] = await Promise.all([
    searchParams,
    getPublicResortData(),
    getCurrentUserProfile(),
  ]);

  const initialCounts: Record<string, number> = {};
  for (const [k, v] of Object.entries(params)) {
    if (k.startsWith('g_') && v) {
      initialCounts[k.slice(2)] = Math.max(0, Number(v) || 0);
    }
  }

  if (userId && profile) {
    const unreadCount = await getUserUnreadNotificationCount(userId);
    return (
      <CustomerAppShell
        settings={data.settings}
        profile={profile}
        title="Reserve a Cottage"
        subtitle={`Lock your cottage with a ${data.settings.hold_expiry_minutes}-minute temporary hold`}
        unreadCount={unreadCount}
        activeNav="reserve"
      >
        <ReservationFlowClient
          settings={data.settings}
          categories={data.categories}
          sessions={data.sessions}
          specialDates={data.specialDates}
          admissionRules={data.admissionRules}
          cottages={data.cottages}
          cottageRules={data.cottageRules}
          profile={profile}
          userId={userId}
          initialDate={params.date}
          initialSessionId={params.session ? Number(params.session) : undefined}
          initialCottageId={params.cottage ? Number(params.cottage) : null}
          initialCounts={Object.keys(initialCounts).length > 0 ? initialCounts : undefined}
          hasBottomNav
        />
      </CustomerAppShell>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-teal-deep">
      <SiteHeader settings={data.settings} profile={profile} />

      <main className="pt-[76px] pb-20">
        <section className="border-b border-stone-line bg-teal-deep py-12 text-white">
          <div className="mx-auto max-w-[1360px] px-6 lg:px-12">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
              Direct Resort Booking Engine
            </p>
            <h1 className="mt-1.5 font-display text-[34px] sm:text-[42px] font-semibold leading-tight">
              Advance Cottage Reservation
            </h1>
            <p className="mt-2 max-w-2xl text-[14.5px] text-white/80">
              Select your session and cottage, review your itemized guest admission and rental
              rates, and lock your slot with a {data.settings.hold_expiry_minutes}-minute temporary
              hold.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-[1360px] px-6 py-10 lg:px-12">
          <ReservationFlowClient
            settings={data.settings}
            categories={data.categories}
            sessions={data.sessions}
            specialDates={data.specialDates}
            admissionRules={data.admissionRules}
            cottages={data.cottages}
            cottageRules={data.cottageRules}
            profile={profile}
            userId={userId}
            initialDate={params.date}
            initialSessionId={params.session ? Number(params.session) : undefined}
            initialCottageId={params.cottage ? Number(params.cottage) : null}
            initialCounts={Object.keys(initialCounts).length > 0 ? initialCounts : undefined}
          />
        </section>
      </main>

      <SiteFooter settings={data.settings} profile={profile} />
    </div>
  );
}
