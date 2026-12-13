import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Check, Eye, Maximize2, ShieldAlert, Sofa, Users } from 'lucide-react';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { formatPHP, formatTime12h } from '@/lib/pricing';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { StatusBadge } from '@/components/StatusBadge';

export const dynamic = 'force-dynamic';

export default async function CottageDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, data, { profile }] = await Promise.all([
    params,
    getPublicResortData(),
    getCurrentUserProfile(),
  ]);

  const cottage = data.cottages.find((c) => c.slug === slug);
  if (!cottage) notFound();

  const rules = data.cottageRules.filter((r) => r.cottage_id === cottage.id);
  const images = cottage.images.length > 0 ? cottage.images : ['/images/springfront-pavilion.jpg'];

  function rateFor(sessionId: number, season: string) {
    const exact = rules.find((r) => r.session_id === sessionId && r.season_type === season);
    const fallback = rules.find((r) => r.session_id === sessionId && r.season_type === 'regular');
    return Number((exact ?? fallback)?.amount ?? 0);
  }

  return (
    <div className="min-h-screen bg-canvas text-teal-deep">
      <SiteHeader settings={data.settings} profile={profile} />

      <main className="pt-[114px] pb-20">
        {/* Breadcrumb strip */}
        <div className="border-b border-stone-line bg-white">
          <div className="mx-auto flex max-w-[1320px] items-center justify-between px-6 py-3.5 text-[12.5px] lg:px-12">
            <Link
              href="/cottages"
              className="inline-flex items-center gap-2 font-display uppercase tracking-[0.14em] text-teal-deep hover:text-sand-dark"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Cottage Catalogue
            </Link>
            <span className="text-teal-deep/60">
              {cottage.category} · Code {cottage.code}
            </span>
          </div>
        </div>

        <div className="mx-auto max-w-[1320px] px-6 pt-10 lg:px-12">
          {/* Banyan Villa Detail Editorial Split */}
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-teal-deep">
                <Image
                  src={images[0]}
                  alt={cottage.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
              </div>
              {images.length > 1 && (
                <div className="grid grid-cols-3 gap-3">
                  {images.map((src, i) => (
                    <div key={i} className="relative aspect-[16/10] overflow-hidden bg-teal-deep">
                      <Image src={src} alt={`${cottage.name} view ${i + 1}`} fill sizes="20vw" className="object-cover" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between border border-stone-line bg-white p-8">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display text-[12px] font-semibold uppercase tracking-[0.22em] text-sand-dark">
                    {cottage.category} · {cottage.code}
                  </span>
                  <StatusBadge status={cottage.status} />
                </div>

                <h1 className="mt-3 font-display text-[36px] font-semibold uppercase leading-tight tracking-[0.08em] text-teal-deep">
                  {cottage.name}
                </h1>
                <p className="mt-3 text-[15px] leading-relaxed text-teal-deep/80">
                  {cottage.description}
                </p>

                {/* Spec Grid */}
                <div className="mt-6 grid grid-cols-2 gap-4 border-y border-stone-line py-5 text-[13.5px]">
                  <div className="flex items-start gap-2.5">
                    <Users className="h-4 w-4 text-sand-dark shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-[10.5px] uppercase tracking-[0.14em] text-teal-deep/60">
                        Capacity
                      </span>
                      <strong>Up to {cottage.max_capacity} guests</strong>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Maximize2 className="h-4 w-4 text-sand-dark shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-[10.5px] uppercase tracking-[0.14em] text-teal-deep/60">
                        Floor Area
                      </span>
                      <strong>{cottage.size_sqm} sqm</strong>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Sofa className="h-4 w-4 text-sand-dark shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-[10.5px] uppercase tracking-[0.14em] text-teal-deep/60">
                        Seating &amp; Layout
                      </span>
                      <strong>{cottage.seating_config}</strong>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Eye className="h-4 w-4 text-sand-dark shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-[10.5px] uppercase tracking-[0.14em] text-teal-deep/60">
                        Vista &amp; Zone
                      </span>
                      <strong>
                        {cottage.view_label} ({cottage.zone})
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Amenities */}
                <div className="mt-6">
                  <h2 className="font-display text-[13px] font-semibold uppercase tracking-[0.18em] text-teal-deep">
                    Included Features &amp; Amenities
                  </h2>
                  <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 text-[13.5px]">
                    {cottage.amenities.map((am) => (
                      <li key={am} className="flex items-center gap-2 text-teal-deep/85">
                        <Check className="h-3.5 w-3.5 text-sand-dark shrink-0" />
                        <span>{am}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {cottage.restrictions && (
                  <div className="mt-6 flex items-start gap-2.5 border border-[#E7CFA1] bg-[#FBF3E4] p-4 text-[13px] text-[#7D5211]">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{cottage.restrictions}</span>
                  </div>
                )}
              </div>

              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Link href={`/reserve?cottage=${cottage.id}`} className="btn-sand w-full">
                  Reserve This Cottage
                </Link>
                <Link href={`/walk-in?cottage=${cottage.id}`} className="btn-outline-sand w-full">
                  Walk-In Preference
                </Link>
              </div>
            </div>
          </div>

          {/* Live Session Pricing Table for this Cottage */}
          <div className="mt-12 border border-stone-line bg-white p-8">
            <h2 className="font-display text-[22px] font-semibold uppercase tracking-[0.14em] text-teal-deep">
              Session Pricing for {cottage.name}
            </h2>
            <p className="mt-1 text-[13.5px] text-teal-deep/70">
              Pricing basis: {cottage.pricing_basis.replace('_', ' ')}. Admission fees per guest category are added separately during checkout.
            </p>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-line bg-canvas/60 text-[11.5px] uppercase tracking-[0.14em] text-teal-deep/75">
                    <th className="p-3.5">Time Session</th>
                    <th className="p-3.5">Schedule</th>
                    <th className="p-3.5">Regular Weekday</th>
                    <th className="p-3.5">Weekend (Sat–Sun)</th>
                    <th className="p-3.5">Peak / Holiday</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-line/70 text-[14px]">
                  {data.sessions.map((s) => (
                    <tr key={s.id}>
                      <td className="p-3.5 font-medium text-teal-deep">{s.name}</td>
                      <td className="p-3.5 text-teal-deep/70">
                        {formatTime12h(s.start_time)} – {formatTime12h(s.end_time)}
                      </td>
                      <td className="p-3.5 font-medium">{formatPHP(rateFor(s.id, 'regular'))}</td>
                      <td className="p-3.5 font-medium">{formatPHP(rateFor(s.id, 'weekend'))}</td>
                      <td className="p-3.5 font-medium">{formatPHP(rateFor(s.id, 'peak'))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter settings={data.settings} />
    </div>
  );
}
