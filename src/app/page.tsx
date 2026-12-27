import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CalendarCheck2,
  Check,
  ChevronDown,
  Droplets,
  Hourglass,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { formatPHP } from '@/lib/pricing';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { HeroBookingBar } from '@/components/HeroBookingBar';
import { CottageCard } from '@/components/CottageCard';
import { RatesAndPoliciesTabs } from '@/components/RatesAndPoliciesTabs';
import { ContactInquiryForm } from '@/components/ContactInquiryForm';
import { StatusBadge } from '@/components/StatusBadge';
import type { Reservation } from '@/types/resort';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  const [{ preview }, data, { userId, profile }] = await Promise.all([
    searchParams,
    getPublicResortData(),
    getCurrentUserProfile(),
  ]);

  if (preview !== '1') {
    if (profile?.role === 'guest') redirect('/portal');
    if (profile?.role === 'staff') redirect('/staff');
    if (profile?.role === 'admin') redirect('/admin');
  }

  let activeReservations: Reservation[] = [];
  let unreadCount = 0;
  if (userId && profile) {
    const supabase = await createClient();
    const [resQ, notifQ] = await Promise.all([
      supabase
        .from('reservations')
        .select('*')
        .eq('user_id', userId)
        .in('status', ['pending_payment', 'payment_verification', 'confirmed', 'checked_in'])
        .order('visit_date', { ascending: true })
        .limit(3),
      supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_read', false),
    ]);
    activeReservations = (resQ.data ?? []) as Reservation[];
    unreadCount = notifQ.count ?? 0;
  }

  const firstName = profile
    ? (profile.full_name || profile.email || 'Guest').split(' ')[0]
    : null;
  const pendingRes = activeReservations.find((r) => r.status === 'pending_payment') ?? null;
  const upcomingRes =
    activeReservations.find((r) =>
      ['confirmed', 'checked_in', 'payment_verification'].includes(r.status)
    ) ?? null;

  const {
    settings,
    categories,
    sessions,
    admissionRules,
    cottages,
    cottageRules,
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
        {/* HERO SECTION */}
        <section className="relative flex min-h-[560px] xl:min-h-[600px] w-full items-center overflow-hidden bg-teal-deep pt-[76px] pb-24">
          <Image
            src="/images/hero-spring.jpg"
            alt={`${settings.resort_name} natural mountain spring pool`}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#102420]/84 via-[#16302B]/52 to-[#16302B]/20" />

          <div className="relative z-10 mx-auto w-full max-w-[1360px] px-6 lg:px-12 py-12">
            <div className="max-w-2xl text-white">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/12 px-4 py-1.5 text-[12px] font-medium text-white/95 backdrop-blur-xs">
                <Droplets className="h-3.5 w-3.5 text-emerald-300" />
                {firstName ? `Welcome back, ${firstName} · ${settings.tagline}` : settings.tagline}
              </span>

              <h1 className="mt-5 font-display text-[40px] sm:text-[56px] font-semibold leading-[1.1] tracking-tight">
                Begin Your Natural Spring Escape
              </h1>
              <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-white/88">
                {settings.description}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                {profile ? (
                  <>
                    <Link href="/reserve" className="btn-sand !py-3 !px-7">
                      <span>Reserve a Cottage</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>

                    <Link href="/portal" className="btn-outline-white !py-3 !px-7">
                      <CalendarCheck2 className="h-4 w-4" />
                      <span>Open My Portal</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href="/cottages" className="btn-sand !py-3 !px-7">
                      <span>Explore Our Cottages</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>

                    <Link href="/walk-in" className="btn-outline-white !py-3 !px-7">
                      <QrCode className="h-4 w-4" />
                      <span>Pre-Register Walk-In</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* FLOATING QUICK BOOKING & WALK-IN BAR */}
        <HeroBookingBar
          sessions={sessions}
          categories={categories}
          cottages={cottages}
          isLoggedIn={!!profile}
        />

        {/* COMPACT LIVE SPRING STATUS & ANNOUNCEMENTS */}
        {(settings.water_condition_note || announcements.length > 0) && (
          <section id="announcements" className="mx-auto mt-8 max-w-6xl px-4 sm:px-6">
            <div className="rounded-2xl border border-stone-line bg-cream/90 p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-teal-booking shadow-2xs">
                    <Droplets className="h-4 w-4" />
                  </div>
                  <div className="text-[13.5px] leading-relaxed text-teal-deep">
                    <strong className="mr-1.5 font-semibold text-teal-deep">
                      Live Spring Status:
                    </strong>
                    <span className="text-teal-deep/85">{settings.water_condition_note}</span>
                  </div>
                </div>
                <StatusBadge status={settings.operating_status} className="shrink-0 self-start md:self-center" />
              </div>

              {announcements.length > 0 && (
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-stone-line/80 pt-3.5 md:grid-cols-2">
                  {announcements.slice(0, 2).map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start gap-2.5 rounded-xl bg-white/75 p-3 text-[13px] text-teal-deep/85"
                    >
                      <AlertCircle className="h-4 w-4 text-sand shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-semibold text-teal-deep">{a.title}:</strong> {a.body}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* SECTION 1: PERSONALIZED MEMBER STRIP (LOGGED IN) OR TWO WAYS TO VISIT (PUBLIC) */}
        {profile ? (
          <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-12">
            {pendingRes ? (
              <div className="flex flex-col gap-5 rounded-2xl border border-[#E7CFA1] bg-[#FBF3E4] p-6 sm:p-7 md:flex-row md:items-center md:justify-between shadow-xs">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#7D5211] shadow-2xs">
                    <Hourglass className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-[#7D5211]">
                        Action Required
                      </span>
                      <StatusBadge status={pendingRes.status} className="!py-0.5" />
                    </div>
                    <h2 className="mt-1 font-display text-[22px] font-semibold text-teal-deep">
                      Complete Deposit for {pendingRes.booking_ref}
                    </h2>
                    <p className="mt-1 text-[13.5px] text-teal-deep/80">
                      {cottages.find((c) => c.id === pendingRes.cottage_id)?.name ?? 'Cottage'} ·{' '}
                      {pendingRes.visit_date} · Required deposit:{' '}
                      <strong>{formatPHP(Number(pendingRes.deposit_required))}</strong>
                    </p>
                  </div>
                </div>
                <Link href="/portal" className="btn-sand shrink-0 self-start md:self-center">
                  Upload Deposit Proof
                </Link>
              </div>
            ) : upcomingRes ? (
              <div className="flex flex-col gap-5 rounded-2xl border border-stone-line bg-white p-6 sm:p-7 md:flex-row md:items-center md:justify-between shadow-xs">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cream text-teal-booking">
                    <CalendarCheck2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-teal-booking">
                        Your Upcoming Visit
                      </span>
                      <StatusBadge status={upcomingRes.status} className="!py-0.5" />
                    </div>
                    <h2 className="mt-1 font-display text-[22px] font-semibold text-teal-deep">
                      {upcomingRes.booking_ref} ·{' '}
                      {cottages.find((c) => c.id === upcomingRes.cottage_id)?.name ?? 'Cottage'}
                    </h2>
                    <p className="mt-1 text-[13.5px] text-teal-deep/75">
                      {upcomingRes.visit_date} · {upcomingRes.total_guests} guests
                      {unreadCount > 0 ? ` · ${unreadCount} unread alert(s)` : ''}
                    </p>
                  </div>
                </div>
                <Link href="/portal" className="btn-teal shrink-0 self-start md:self-center">
                  <QrCode className="h-4 w-4" />
                  Open My Portal &amp; QR Pass
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-5 rounded-2xl border border-stone-line bg-white p-6 sm:p-7 md:flex-row md:items-center md:justify-between shadow-xs">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cream text-teal-booking">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-[22px] font-semibold text-teal-deep">
                      Ready for your next spring visit, {firstName}?
                    </h2>
                    <p className="mt-1 text-[13.5px] text-teal-deep/75">
                      Browse cottages with live availability or review your past visits and receipts
                      anytime in your portal.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Link href="/portal" className="btn-outline-sand !py-2.5 !px-5 !text-[13px]">
                    My Portal
                    {unreadCount > 0 && (
                      <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-semibold text-white">
                        <Bell className="h-3 w-3" /> {unreadCount}
                      </span>
                    )}
                  </Link>
                  <Link href="/cottages" className="btn-outline-sand !py-2.5 !px-5 !text-[13px]">
                    Browse Cottages
                  </Link>
                  <Link href="/reserve" className="btn-sand !py-2.5 !px-5 !text-[13px]">
                    Reserve a Cottage
                  </Link>
                </div>
              </div>
            )}
          </section>
        ) : (
          <section className="bg-canvas py-16">
            <div className="mx-auto max-w-6xl px-6 lg:px-8">
              <div className="mx-auto max-w-2xl text-center">
                <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
                  Designed for Calm Arrivals
                </p>
                <h2 className="mt-2 font-display text-[32px] sm:text-[38px] font-semibold leading-tight text-teal-deep">
                  Two Simple Ways to Visit
                </h2>
              </div>

              <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
                {/* 01: Walk-In Pre-Registration */}
                <div className="flex flex-col rounded-2xl border border-stone-line bg-white p-8 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cream text-teal-booking">
                      <QrCode className="h-6 w-6" />
                    </div>
                    <span className="font-display text-[26px] font-semibold text-stone-line">
                      01
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-[24px] font-semibold text-teal-deep">
                    Walk-In Pre-Registration
                  </h3>
                  <p className="mt-2.5 flex-1 text-[14.5px] leading-relaxed text-teal-deep/75">
                    Skip peak-season queues by entering your group details online before reaching reception.
                    Receive a queue reference and QR code; staff verify headcount, apply discounts, and
                    confirm final admission at the desk.
                  </p>
                  <div className="mt-6">
                    <Link href="/walk-in" className="btn-outline-sand w-full sm:w-auto">
                      Start Walk-In Form
                    </Link>
                  </div>
                </div>

                {/* 02: Advance Cottage Reservation */}
                <div className="flex flex-col rounded-2xl border border-stone-line bg-white p-8 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sand/12 text-sand">
                      <CalendarCheck2 className="h-6 w-6" />
                    </div>
                    <span className="font-display text-[26px] font-semibold text-stone-line">
                      02
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-[24px] font-semibold text-teal-deep">
                    Advance Cottage Reservation
                  </h3>
                  <p className="mt-2.5 flex-1 text-[14.5px] leading-relaxed text-teal-deep/75">
                    Filter cottages by capacity, zone, and amenities for your chosen date and time session.
                    Protected by a {settings.hold_expiry_minutes}-minute temporary hold and database-level
                    double-booking locks while you complete your {settings.deposit_percent}% deposit.
                  </p>
                  <div className="mt-6">
                    <Link href="/reserve" className="btn-sand w-full sm:w-auto">
                      Reserve a Cottage
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* SECTION 2: LIVING MOUNTAIN SPRING (REVERSED: TEXT LEFT, PHOTO RIGHT) */}
        <section id="natural-spring" className="border-y border-stone-line bg-white py-20">
          <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
                  Living Mountain Source
                </p>
                <h2 className="mt-2 font-display text-[32px] sm:text-[38px] font-semibold leading-tight text-teal-deep">
                  Fed Continuously by Natural Spring Water
                </h2>
                <p className="mt-4 text-[15px] leading-relaxed text-teal-deep/80">
                  {settings.natural_water_overview}
                </p>

                {/* Metric Tiles */}
                <div className="mt-6 grid grid-cols-2 gap-3.5">
                  <div className="rounded-2xl border border-stone-line bg-cream/70 p-4">
                    <span className="block font-display text-[30px] font-semibold leading-none text-teal-booking">
                      {settings.max_pool_capacity}
                    </span>
                    <span className="mt-1.5 block text-[12px] font-medium text-teal-deep/75">
                      Pool Guest Limit
                    </span>
                  </div>
                  <div className="rounded-2xl border border-stone-line bg-cream/70 p-4">
                    <span className="block font-display text-[30px] font-semibold leading-none text-sand">
                      {settings.max_daily_capacity}
                    </span>
                    <span className="mt-1.5 block text-[12px] font-medium text-teal-deep/75">
                      Daily Resort Cap
                    </span>
                  </div>
                </div>

                <div className="mt-6 space-y-2.5 text-[14px] text-teal-deep/85">
                  <p className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-teal-booking shrink-0 mt-1" />
                    <span>
                      Staff-monitored water flow, weather advisories, and scheduled limestone flushing.
                    </span>
                  </p>
                  <p className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-teal-booking shrink-0 mt-1" />
                    <span>
                      Clear session hours and live operating status published directly from the desk.
                    </span>
                  </p>
                </div>

                <div className="mt-7">
                  <Link href="/#rates-policies" className="btn-outline-sand">
                    Read Pool Safety Guidelines
                  </Link>
                </div>
              </div>

              <div className="relative aspect-[16/11] w-full overflow-hidden rounded-3xl bg-teal-deep shadow-md lg:col-span-7">
                <Image
                  src="/images/spring-pool.jpg"
                  alt="Natural gravity-fed mountain spring cascading over warm limestone ledges"
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: FEATURED COTTAGES (LEFT-ALIGNED HEADER + 3-COL GRID) */}
        <section className="bg-canvas py-20">
          <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
                  Curated Springfront Spaces
                </p>
                <h2 className="mt-1.5 font-display text-[32px] sm:text-[38px] font-semibold leading-tight text-teal-deep">
                  Featured Cottages
                </h2>
                <p className="mt-2 max-w-xl text-[14.5px] text-teal-deep/75">
                  Choose from springfront pavilions, shaded poolside cabanas, and spacious family
                  bamboo villas—each with transparent session pricing and live availability.
                </p>
              </div>
              <Link href="/cottages" className="btn-outline-sand shrink-0 self-start sm:self-end">
                View All {cottages.length} Cottages
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
              {displayCottages.map((cottage) => (
                <CottageCard
                  key={cottage.id}
                  cottage={cottage}
                  startingPrice={getStartingCottagePrice(cottage.id)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: LIVE RATES, SESSIONS & POLICIES (LIGHT SURFACE) */}
        <RatesAndPoliciesTabs
          settings={settings}
          categories={categories}
          sessions={sessions}
          admissionRules={admissionRules}
          cottages={cottages}
          cottageRules={cottageRules}
        />

        {/* SECTION 5: FREQUENTLY ASKED QUESTIONS (2-COLUMN SPLIT) */}
        <section id="faqs" className="bg-canvas py-20">
          <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
              <div className="lg:col-span-4 lg:sticky lg:top-[104px]">
                <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
                  Before You Arrive
                </p>
                <h2 className="mt-2 font-display text-[32px] sm:text-[36px] font-semibold leading-tight text-teal-deep">
                  Frequently Asked Questions
                </h2>
                <p className="mt-3 text-[14.5px] leading-relaxed text-teal-deep/75">
                  Everything you need to know about session timing, natural spring water policies,
                  walk-in pre-registration, and reservation holds.
                </p>
                <Link href="/#contact" className="btn-outline-sand mt-6">
                  Ask Our Reception Team
                </Link>
              </div>

              <div className="space-y-3.5 lg:col-span-8">
                {faqs.map((faq) => (
                  <details
                    key={faq.id}
                    className="group rounded-2xl border border-stone-line bg-white p-5 sm:p-6 shadow-xs transition open:border-teal-booking/40"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                      <span className="font-display text-[19px] font-semibold text-teal-deep">
                        {faq.question}
                      </span>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="hidden sm:inline-block rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-teal-booking">
                          {faq.category}
                        </span>
                        <ChevronDown className="h-4 w-4 text-teal-deep/55 transition-transform group-open:rotate-180" />
                      </div>
                    </summary>
                    <p className="mt-3 text-[14.5px] leading-relaxed text-teal-deep/80">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: CONTACT & INQUIRY */}
        <ContactInquiryForm settings={settings} />
      </main>

      <SiteFooter settings={settings} profile={profile} />
    </div>
  );
}
