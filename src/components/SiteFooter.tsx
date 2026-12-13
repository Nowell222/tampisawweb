import Link from 'next/link';
import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import { TampisawCrest } from '@/components/TampisawCrest';
import type { ResortSettings } from '@/types/resort';

export function SiteFooter({ settings }: { settings: ResortSettings }) {
  return (
    <footer className="no-print bg-sand text-white">
      <div className="mx-auto max-w-[1440px] px-6 lg:px-12">
        {/* Top Band: Contact info + White-outlined CTAs (exact Banyan Tree Footer architecture) */}
        <div className="flex flex-col gap-6 border-b border-white/30 py-10 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2 text-[13.5px] text-white/95">
            <span className="inline-flex items-center gap-2">
              <Phone className="h-4 w-4" />
              {settings.phone}
            </span>
            <span className="inline-flex items-center gap-2">
              <Mail className="h-4 w-4" />
              {settings.email}
            </span>
            <span className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4" />
              {settings.operating_hours_label}
            </span>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/walk-in" className="btn-outline-white !py-2.5 !px-6 !text-[13px]">
              Walk-In Pre-Register
            </Link>
            <Link
              href="/reserve"
              className="inline-flex items-center justify-center bg-teal-deep px-6 py-2.5 font-display text-[13px] font-semibold uppercase tracking-[0.14em] text-white hover:bg-teal-booking transition"
            >
              Reserve a Cottage
            </Link>
          </div>
        </div>

        {/* Middle 4-Column Directory */}
        <div className="grid grid-cols-1 gap-10 border-b border-white/30 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <h3 className="font-display text-[13px] font-semibold uppercase tracking-[0.2em] text-white/80 mb-4">
              The Sanctuary
            </h3>
            <ul className="space-y-2.5 text-[14px] text-white/95">
              <li>
                <Link href="/#natural-spring" className="hover:underline">
                  Natural Spring Waters
                </Link>
              </li>
              <li>
                <Link href="/#experiences" className="hover:underline">
                  Dining &amp; Resort Add-Ons
                </Link>
              </li>
              <li>
                <Link href="/#announcements" className="hover:underline">
                  Operating &amp; Water Advisories
                </Link>
              </li>
              <li>
                <Link href="/#rates-policies" className="hover:underline">
                  Safety &amp; Pool Guidelines
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-[13px] font-semibold uppercase tracking-[0.2em] text-white/80 mb-4">
              Cottages &amp; Pavilions
            </h3>
            <ul className="space-y-2.5 text-[14px] text-white/95">
              <li>
                <Link href="/cottages?category=Springfront%20Pavilion" className="hover:underline">
                  Springfront Pavilions
                </Link>
              </li>
              <li>
                <Link href="/cottages?category=Poolside%20Cabana" className="hover:underline">
                  Poolside Cabanas
                </Link>
              </li>
              <li>
                <Link href="/cottages?category=Family%20Bamboo%20Villa" className="hover:underline">
                  Family Bamboo Villas
                </Link>
              </li>
              <li>
                <Link href="/cottages?category=Garden%20Gazebo" className="hover:underline">
                  Garden Sanctuary Gazebos
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-[13px] font-semibold uppercase tracking-[0.2em] text-white/80 mb-4">
              Guest Services
            </h3>
            <ul className="space-y-2.5 text-[14px] text-white/95">
              <li>
                <Link href="/walk-in" className="hover:underline">
                  Walk-In Queue Pre-Registration
                </Link>
              </li>
              <li>
                <Link href="/reserve" className="hover:underline">
                  Advance Cottage Reservation
                </Link>
              </li>
              <li>
                <Link href="/portal" className="hover:underline">
                  Guest Portal &amp; My Bookings
                </Link>
              </li>
              <li>
                <Link href="/#faqs" className="hover:underline">
                  Frequently Asked Questions
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-[13px] font-semibold uppercase tracking-[0.2em] text-white/80 mb-4">
              Location &amp; Operations
            </h3>
            <p className="text-[14px] text-white/95 flex items-start gap-2 mb-3">
              <MapPin className="h-4 w-4 shrink-0 mt-1" />
              <span>{settings.address}</span>
            </p>
            <ul className="space-y-2 text-[13.5px] text-white/90">
              <li>
                <Link href="/staff" className="hover:underline">
                  Reception &amp; Cashier Desk →
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:underline">
                  Resort Manager Admin →
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal & Centered Crest */}
        <div className="flex flex-col items-center justify-between gap-6 py-8 md:flex-row">
          <div className="text-[12.5px] text-white/85 text-center md:text-left">
            <p>© {new Date().getFullYear()} {settings.resort_name}. All rights reserved.</p>
            <p className="mt-1 text-white/75">
              Rates shown reflect active resort configuration in {settings.currency} ({settings.timezone}).
            </p>
          </div>

          <TampisawCrest className="h-11 w-11 shrink-0" color="#FFFFFF" />

          <div className="text-[11px] uppercase tracking-[0.18em] text-white/85 text-center md:text-right">
            Living Mountain Spring Sanctuary
          </div>
        </div>
      </div>
    </footer>
  );
}
