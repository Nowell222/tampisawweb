import Image from 'next/image';
import Link from 'next/link';
import {
  AlertCircle,
  CalendarCheck2,
  ChevronRight,
  Droplets,
  QrCode,
  Sparkles,
  Check,
} from 'lucide-react';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { formatPHP } from '@/lib/pricing';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { HeroBookingBar } from '@/components/HeroBookingBar';
import { CottageCard } from '@/components/CottageCard';
import { RatesAndPoliciesTabs } from '@/components/RatesAndPoliciesTabs';
import { ContactInquiryForm } from '@/components/ContactInquiryForm';
import { StatusBadge } from '@/components/StatusBadge';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [data, { profile }] = await Promise.all([
    getPublicResortData(),
    getCurrentUserProfile(),
  ]);

  const {
    settings,
    categories,
    sessions,
    admissionRules,
    cottages,
    cottageRules,
    addons,
    announcements,
    faqs,
  } = data;

  const featuredCottages = cottages.filter((c) => c.is_featured).slice(0, 3);
  const displayCottages = featuredCottages.length >= 3 ? featuredCottages : cottages.slice(0, 3);

  function getStartingCottagePrice(cottageId: number) {
    const matching = cottageRules.filter((r) => r.cottage_id === cottageId && r.season_type === 'regular');
    if (matching.length === 0) return 0;
    return Math.min(...matching.map((m) => Number(m.amount)));
  }

  return (
    <div className="min-h-screen bg-canvas text-teal-deep">
      <SiteHeader settings={settings} profile={profile} transparentOnHero />

      <main>
        {/* SECTION 1: FULL-BLEED CINEMATIC HERO (~540–580px so Hero + Flush Booking Bar fit above the fold) */}
        <section className="relative h-[535px] xl:h-[580px] w-full overflow-hidden bg-teal-deep pt-[114px]">
          <Image
            src="/images/hero-spring.jpg"
            alt={`${settings.resort_name} natural mountain spring pool`}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#061D21]/82 via-[#0A2E33]/48 to-transparent" />

          <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-center px-6 lg:px-14 pb-8">
            <div className="max-w-2xl text-white">
              <p className="font-display text-[13px] font-semibold uppercase tracking-[0.28em] text-sand">
                {settings.tagline}
              </p>
              <h1 className="mt-3 font-display text-[42px] sm:text-[54px] font-bold uppercase leading-[1.15] tracking-[0.14em]">
                Begin Your Sanctuary
              </h1>
              <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-white/90">
                {settings.description}
              </p>

              {/* Editorial Circle-Chevron Link (Signature Banyan Tree CTA) */}
              <div className="mt-7 flex flex-wrap items-center gap-6">
                <Link
                  href="/cottages"
                  className="group inline-flex items-center gap-3 font-display text-[17px] font-medium tracking-[0.06em] text-white hover:text-sand transition"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/75 group-hover:border-sand transition">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                  <span>Explore Our Cottages</span>
                </Link>

                <Link
                  href="/walk-in"
                  className="group inline-flex items-center gap-3 font-display text-[17px] font-medium tracking-[0.06em] text-white/90 hover:text-sand transition"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/55 group-hover:border-sand transition">
                    <QrCode className="h-3.5 w-3.5" />
                  </span>
                  <span>Pre-Register Walk-In</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: ATTACHED WHITE BOOKING & WALK-IN BAR (Flush beneath Hero) */}
        <HeroBookingBar sessions={sessions} categories={categories} cottages={cottages} />

        {/* SECTION 3: LIVE OPERATING & WATER CONDITION NOTICE BAND (Sec. 15.5) */}
        {(settings.water_condition_note || announcements.length > 0) && (
          <section id="announcements" className="border-b border-stone-line bg-cream">
            <div className="mx-auto max-w-[1440px] px-6 py-4 lg:px-10">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex items-start gap-3">
                  <Droplets className="h-4 w-4 text-teal-booking shrink-0 mt-1" />
                  <div className="text-[13.5px] text-teal-deep">
                    <strong className="font-display uppercase tracking-[0.14em] text-[12px] mr-2">
                      Live Spring Status:
                    </strong>
                    <span>{settings.water_condition_note}</span>
                  </div>
                </div>
                <StatusBadge status={settings.operating_status} className="shrink-0 self-start md:self-center" />
              </div>

              {announcements.length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-3 border-t border-stone-line/70 pt-3 md:grid-cols-2">
                  {announcements.slice(0, 2).map((a) => (
                    <div key={a.id} className="flex items-start gap-2.5 text-[13px] text-teal-deep/85">
                      <AlertCircle className="h-4 w-4 text-sand-dark shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-medium text-teal-deep">{a.title}:</strong> {a.body}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* SECTION 4: DISCOVER OUR COTTAGES (Crisp White Surface, Banyan Section Rhythm) */}
        <section className="bg-white py-20">
          <div className="mx-auto max-w-[1360px] px-6 lg:px-12">
            <div className="text-center">
              <p className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-sand-dark">
                Curated Springfront Spaces
              </p>
              <h2 className="mt-2 font-display text-[36px] sm:text-[40px] font-semibold uppercase tracking-[0.14em] text-teal-deep">
                Discover Our Cottages
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-[14.5px] text-teal-deep/75">
                Choose from direct springfront pavilions, billowing linen cabanas, and elevated family
                bamboo villas—each with transparent session pricing and real-time availability.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
              {displayCottages.map((cottage) => (
                <CottageCard
                  key={cottage.id}
                  cottage={cottage}
                  startingPrice={getStartingCottagePrice(cottage.id)}
                />
              ))}
            </div>

            <div className="mt-12 text-center">
              <Link href="/cottages" className="btn-outline-sand">
                View All {cottages.length} Cottages &amp; Filter by Amenities
              </Link>
            </div>
          </div>
        </section>

        {/* SECTION 5: NATURAL-WATER SPRING EDITORIAL SPLIT (Banyan HorizontalCardView on #EBE9E4) */}
        <section id="natural-spring" className="bg-canvas py-20">
          <div className="mx-auto max-w-[1360px] px-6 lg:px-12">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-teal-deep lg:col-span-7">
                <Image
                  src="/images/spring-pool.jpg"
                  alt="Natural gravity-fed mountain spring cascading over warm limestone ledges"
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
              </div>

              <div className="lg:col-span-5 lg:pl-6">
                <p className="font-display text-[12px] font-semibold uppercase tracking-[0.24em] text-sand-dark">
                  Living Mountain Source
                </p>
                <h2 className="mt-2 font-display text-[30px] sm:text-[34px] font-semibold uppercase leading-[1.28] tracking-[0.14em] text-teal-deep">
                  Fed Continuously by Natural Spring Water
                </h2>
                <p className="mt-5 text-[14.5px] leading-relaxed text-teal-deep/80">
                  {settings.natural_water_overview}
                </p>

                <div className="mt-6 space-y-2.5 border-t border-stone-line pt-5 text-[13.5px] text-teal-deep/85">
                  <p className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-sand-dark shrink-0 mt-0.5" />
                    <span>
                      Daily safe capacity monitoring ({settings.max_pool_capacity} pool guests /{' '}
                      {settings.max_daily_capacity} daily resort limit).
                    </span>
                  </p>
                  <p className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-sand-dark shrink-0 mt-0.5" />
                    <span>
                      Staff-monitored water flow, weather advisories, and scheduled limestone flushing.
                    </span>
                  </p>
                </div>

                <div className="mt-7">
                  <Link href="/#rates-policies" className="btn-outline-sand">
                    Read Pool Safety Guidelines
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: TWO CONNECTED VISIT FLOWS (3-Up Pillars on Stone Canvas) */}
        <section className="bg-canvas pb-20">
          <div className="mx-auto max-w-[1360px] px-6 lg:px-12">
            <div className="mb-10 text-center">
              <p className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-sand-dark">
                Designed for Calm Arrivals
              </p>
              <h2 className="mt-2 font-display text-[32px] sm:text-[38px] font-semibold uppercase tracking-[0.14em] text-teal-deep">
                Seamless Admission &amp; Booking
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
              {/* Pillar 1: Walk-In Pre-Registration */}
              <div className="flex flex-col border border-stone-line bg-white p-7">
                <div className="flex h-11 w-11 items-center justify-center border border-sand bg-cream text-teal-deep">
                  <QrCode className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-[22px] font-medium text-teal-deep">
                  Walk-In Pre-Registration
                </h3>
                <p className="mt-2.5 flex-1 text-[14px] leading-relaxed text-teal-deep/75">
                  Skip peak-season queues by entering your group details online before reaching reception.
                  Receive a queue reference and QR code; staff verify headcount, apply discounts, and
                  confirm final admission at the desk.
                </p>
                <Link href="/walk-in" className="btn-outline-sand mt-6 w-full !py-2.5 !text-[12.5px]">
                  Start Walk-In Form
                </Link>
              </div>

              {/* Pillar 2: Advance Cottage Reservation */}
              <div className="flex flex-col border border-stone-line bg-white p-7">
                <div className="flex h-11 w-11 items-center justify-center border border-sand bg-cream text-teal-deep">
                  <CalendarCheck2 className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-[22px] font-medium text-teal-deep">
                  Advance Cottage Reservation
                </h3>
                <p className="mt-2.5 flex-1 text-[14px] leading-relaxed text-teal-deep/75">
                  Filter cottages by capacity, zone, and amenities for your chosen date and time session.
                  Protected by a {settings.hold_expiry_minutes}-minute temporary hold and database-level
                  double-booking locks while you complete your {settings.deposit_percent}% deposit.
                </p>
                <Link href="/reserve" className="btn-sand mt-6 w-full !py-2.5 !text-[12.5px]">
                  Reserve a Cottage
                </Link>
              </div>

              {/* Pillar 3: Pre-Checkout Add-Ons */}
              <div className="flex flex-col border border-stone-line bg-white p-7">
                <div className="flex h-11 w-11 items-center justify-center border border-sand bg-cream text-teal-deep">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-[22px] font-medium text-teal-deep">
                  Curated Resort Add-Ons
                </h3>
                <p className="mt-2.5 flex-1 text-[14px] leading-relaxed text-teal-deep/75">
                  Enhance your session before checkout with our Heritage Boodle Feast, springfront
                  Hilot massage, charcoal grill kits, or linen &amp; locker bundles—calculated clearly in
                  one itemized bill.
                </p>
                <Link href="/#experiences" className="btn-outline-sand mt-6 w-full !py-2.5 !text-[12.5px]">
                  Preview Experiences
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 7: FULL-BLEED ATMOSPHERIC BANNER (Banyan Exclusive Offers Rhythm) */}
        <section className="relative flex min-h-[460px] items-center overflow-hidden bg-teal-deep py-20">
          <Image
            src="/images/family-bamboo-villa.jpg"
            alt="Family Bamboo Villa and curated dining experiences"
            fill
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#061D21]/85 via-[#0A2E33]/65 to-[#0A2E33]/25" />

          <div className="relative z-10 mx-auto max-w-[1360px] px-6 lg:px-14 w-full">
            <div className="max-w-xl text-white">
              <p className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-sand">
                Enhance Your Stay Before Checkout
              </p>
              <h2 className="mt-3 font-display text-[38px] sm:text-[44px] font-bold uppercase leading-[1.2] tracking-[0.14em]">
                Dining, Hilot &amp; Spring Rituals
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-white/85">
                Customize your cottage reservation with traditional riverside Hilot massages, fresh
                Laguna boodle feasts, and ready-to-light charcoal hearths—prepared for your exact
                session time.
              </p>
              <Link
                href="/reserve"
                className="mt-7 group inline-flex items-center gap-3 font-display text-[17px] font-medium text-white hover:text-sand transition"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/75 group-hover:border-sand">
                  <ChevronRight className="h-4 w-4" />
                </span>
                <span>Build Your Session Package</span>
              </Link>
            </div>
          </div>
        </section>

        {/* SECTION 8: EXPERIENCES & ADD-ONS PREVIEW (Live from public.addons) */}
        <section id="experiences" className="bg-canvas py-20">
          <div className="mx-auto max-w-[1360px] px-6 lg:px-12">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-sand-dark">
                  Optional Pre-Checkout Enhancements
                </p>
                <h2 className="mt-2 font-display text-[34px] font-semibold uppercase tracking-[0.14em] text-teal-deep">
                  Resort Add-Ons &amp; Dining
                </h2>
              </div>
              <Link href="/reserve" className="btn-sand !py-2.5 !px-6 !text-[12.5px]">
                Add During Reservation
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {addons.map((addon) => (
                <div key={addon.id} className="flex flex-col border border-stone-line bg-white">
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-teal-deep">
                    <Image
                      src={addon.image_url || '/images/spring-pool.jpg'}
                      alt={addon.name}
                      fill
                      sizes="(max-width: 1024px) 100vw, 33vw"
                      className="object-cover"
                    />
                    <span className="absolute left-3 top-3 bg-teal-deep/85 px-2.5 py-1 font-display text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white">
                      {addon.category.replace('_', ' & ')}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-[21px] font-medium leading-snug text-teal-deep">
                        {addon.name}
                      </h3>
                      <div className="text-right shrink-0">
                        <span className="block font-display text-[19px] font-semibold text-teal-deep">
                          {formatPHP(Number(addon.price))}
                        </span>
                        <span className="text-[11px] uppercase tracking-[0.1em] text-teal-deep/60">
                          {addon.pricing_mode.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-[13.5px] text-teal-deep/75">{addon.description}</p>
                    <ul className="mt-4 space-y-1.5 border-t border-stone-line/70 pt-3 text-[12.5px] text-teal-deep/80">
                      {addon.inclusions.map((inc, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="h-3.5 w-3.5 text-sand-dark shrink-0 mt-0.5" />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 9: LIVE RATES, SESSIONS & POLICIES DARK TAB SWITCHER */}
        <RatesAndPoliciesTabs
          settings={settings}
          categories={categories}
          sessions={sessions}
          admissionRules={admissionRules}
          cottages={cottages}
          cottageRules={cottageRules}
        />

        {/* SECTION 10: FREQUENTLY ASKED QUESTIONS */}
        <section id="faqs" className="bg-canvas py-20">
          <div className="mx-auto max-w-[1000px] px-6 lg:px-10">
            <div className="text-center">
              <p className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-sand-dark">
                Before You Arrive
              </p>
              <h2 className="mt-2 font-display text-[34px] font-semibold uppercase tracking-[0.14em] text-teal-deep">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="mt-10 divide-y divide-stone-line border border-stone-line bg-white">
              {faqs.map((faq) => (
                <details key={faq.id} className="group p-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-[19px] font-medium text-teal-deep">
                    <span>{faq.question}</span>
                    <span className="text-sand-dark text-xs uppercase tracking-[0.16em] shrink-0">
                      {faq.category}
                    </span>
                  </summary>
                  <p className="mt-3 text-[14.5px] leading-relaxed text-teal-deep/80">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 11: CONTACT & INQUIRY */}
        <ContactInquiryForm settings={settings} />
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
