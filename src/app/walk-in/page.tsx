import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { WalkInFlowClient } from '@/components/WalkInFlowClient';

export const dynamic = 'force-dynamic';

export default async function WalkInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [params, data, { profile }] = await Promise.all([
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

  return (
    <div className="min-h-screen bg-canvas text-teal-deep">
      <SiteHeader settings={data.settings} profile={profile} />

      <main className="pt-[114px] pb-20">
        <section className="border-b border-stone-line bg-teal-deep py-12 text-white">
          <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
            <p className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-sand">
              Peak-Season Queue Express
            </p>
            <h1 className="mt-1.5 font-display text-[36px] sm:text-[42px] font-bold uppercase tracking-[0.14em]">
              Walk-In Pre-Registration
            </h1>
            <p className="mt-2 max-w-2xl text-[14.5px] text-white/80">
              Submit your group details before approaching reception to receive an instant reference
              and QR queue pass. No account required.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-[1320px] px-6 py-10 lg:px-12">
          <WalkInFlowClient
            settings={data.settings}
            categories={data.categories}
            sessions={data.sessions}
            specialDates={data.specialDates}
            admissionRules={data.admissionRules}
            cottages={data.cottages}
            cottageRules={data.cottageRules}
            addons={data.addons}
            profile={profile}
            initialDate={params.date}
            initialSessionId={params.session ? Number(params.session) : undefined}
            initialCottageId={params.cottage ? Number(params.cottage) : null}
            initialCounts={Object.keys(initialCounts).length > 0 ? initialCounts : undefined}
          />
        </section>
      </main>

      <SiteFooter settings={data.settings} />
    </div>
  );
}
