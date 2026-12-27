import Link from 'next/link';
import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import { TampisawCrest } from '@/components/TampisawCrest';
import type { Profile, ResortSettings } from '@/types/resort';

export function SiteFooter({
  settings,
  profile = null,
}: {
  settings: ResortSettings;
  profile?: Profile | null;
}) {
  const isLoggedIn = !!profile;
  const isStaff = profile?.role === 'staff' || profile?.role === 'admin';
  const isAdmin = profile?.role === 'admin';

  return (
    <footer className="no-print bg-teal-deep text-white">
      <div className="mx-auto max-w-[1440px] px-6 py-14 lg:px-12">
        {/* Top Callout Banner */}
        <div className="flex flex-col gap-6 rounded-2xl border border-white/15 bg-white/[0.06] p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-[26px] sm:text-[30px] font-semibold leading-tight text-white">
              Plan Your Natural Spring Getaway
            </h2>
            <p className="mt-1.5 max-w-xl text-[14px] text-white/75">
              {isLoggedIn
                ? 'Manage your upcoming reservations and QR check-in passes from your portal, or book another cottage session online.'
                : 'Pre-register online for faster walk-in reception check-in, or reserve a springfront cottage with live availability and transparent session rates.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            {isLoggedIn ? (
              <Link href="/portal" className="btn-outline-white !py-2.5 !px-5 !text-[13px]">
                Open My Portal
              </Link>
            ) : (
              <Link href="/walk-in" className="btn-outline-white !py-2.5 !px-5 !text-[13px]">
                Walk-In Pre-Register
              </Link>
            )}
            <Link href="/reserve" className="btn-sand !py-2.5 !px-5 !text-[13px]">
              Reserve a Cottage
            </Link>
          </div>
        </div>

        {/* Middle 4-Column Directory */}
        <div className="grid grid-cols-1 gap-10 border-b border-white/15 py-12 sm:grid-cols-2 lg:grid-cols-4">
          {/* Col 1: Brand & Contact */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <TampisawCrest className="h-9 w-9 shrink-0" color="#FFFFFF" />
              <div className="leading-none">
                <span className="block font-display text-[19px] font-semibold text-white">
                  Tampisaw
                </span>
                <span className="block text-[10px] text-white/65 mt-0.5">
                  Natural Spring Resort
                </span>
              </div>
            </div>

            <div className="space-y-2.5 text-[13.5px] text-white/80">
              <p className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-sand shrink-0 mt-0.5" />
                <span>{settings.address}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-sand shrink-0" />
                <span>{settings.phone}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-sand shrink-0" />
                <span>{settings.email}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-sand shrink-0" />
                <span>{settings.operating_hours_label}</span>
              </p>
            </div>
          </div>

          {/* Col 2: Explore */}
          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/55 mb-4">
              Explore
            </h3>
            <ul className="space-y-2.5 text-[14px] text-white/85">
              <li>
                <Link href="/#natural-spring" className="hover:text-white hover:underline">
                  Natural Spring Waters
                </Link>
              </li>
              <li>
                <Link href="/#announcements" className="hover:text-white hover:underline">
                  Operating Advisories
                </Link>
              </li>
              <li>
                <Link href="/#rates-policies" className="hover:text-white hover:underline">
                  Rates &amp; Safety Policies
                </Link>
              </li>
              <li>
                <Link href="/#faqs" className="hover:text-white hover:underline">
                  Frequently Asked Questions
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Cottages */}
          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/55 mb-4">
              Cottages
            </h3>
            <ul className="space-y-2.5 text-[14px] text-white/85">
              <li>
                <Link href="/cottages?category=Springfront%20Pavilion" className="hover:text-white hover:underline">
                  Springfront Pavilions
                </Link>
              </li>
              <li>
                <Link href="/cottages?category=Poolside%20Cabana" className="hover:text-white hover:underline">
                  Poolside Cabanas
                </Link>
              </li>
              <li>
                <Link href="/cottages?category=Family%20Bamboo%20Villa" className="hover:text-white hover:underline">
                  Family Bamboo Villas
                </Link>
              </li>
              <li>
                <Link href="/cottages?category=Garden%20Gazebo" className="hover:text-white hover:underline">
                  Garden Gazebos
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Services & Account */}
          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/55 mb-4">
              {isLoggedIn ? 'Services & Account' : 'Guest Services'}
            </h3>
            <ul className="space-y-2.5 text-[14px] text-white/85">
              {!isLoggedIn && (
                <li>
                  <Link href="/walk-in" className="hover:text-white hover:underline">
                    Walk-In Queue
                  </Link>
                </li>
              )}
              <li>
                <Link href="/reserve" className="hover:text-white hover:underline">
                  Advance Reservation
                </Link>
              </li>
              <li>
                <Link href="/portal" className="hover:text-white hover:underline">
                  {isLoggedIn ? 'My Portal' : 'Guest Portal'}
                </Link>
              </li>
              {isStaff && (
                <li>
                  <Link href="/staff" className="hover:text-white hover:underline">
                    Reception Desk →
                  </Link>
                </li>
              )}
              {isAdmin && (
                <li>
                  <Link href="/admin" className="hover:text-white hover:underline">
                    Manager Admin →
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Bottom Legal Strip */}
        <div className="flex flex-col items-center justify-between gap-3 pt-7 text-[12.5px] text-white/65 md:flex-row">
          <p>© {new Date().getFullYear()} {settings.resort_name}. All rights reserved.</p>
          <p>
            Rates reflect active resort configuration in {settings.currency} ({settings.timezone}).
          </p>
        </div>
      </div>
    </footer>
  );
}
