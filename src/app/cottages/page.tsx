import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { CottageCatalogueClient } from '@/components/CottageCatalogueClient';

export const dynamic = 'force-dynamic';

export default async function CottagesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const [{ category }, data, { profile }] = await Promise.all([
    searchParams,
    getPublicResortData(),
    getCurrentUserProfile(),
  ]);

  return (
    <div className="min-h-screen bg-canvas text-teal-deep">
      <SiteHeader settings={data.settings} profile={profile} />

      <main className="pt-[114px]">
        {/* Editorial Page Banner */}
        <section className="border-b border-stone-line bg-teal-deep py-16 text-white">
          <div className="mx-auto max-w-[1360px] px-6 lg:px-12">
            <p className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-sand">
              Accommodations &amp; Pavilions
            </p>
            <h1 className="mt-2 font-display text-[38px] sm:text-[46px] font-bold uppercase tracking-[0.14em]">
              Cottage Catalogue
            </h1>
            <p className="mt-3 max-w-2xl text-[15px] text-white/80">
              Browse every springfront pavilion, poolside cabana, and elevated family bamboo villa.
              Filter by capacity, amenities, and live session availability.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-[1360px] px-6 py-12 lg:px-12">
          <CottageCatalogueClient
            cottages={data.cottages}
            sessions={data.sessions}
            specialDates={data.specialDates}
            cottageRules={data.cottageRules}
            initialCategory={category || 'All'}
          />
        </section>
      </main>

      <SiteFooter settings={data.settings} />
    </div>
  );
}
