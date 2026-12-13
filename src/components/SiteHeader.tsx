'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X, User, Shield, ClipboardList, LogOut } from 'lucide-react';
import { TampisawCrest } from '@/components/TampisawCrest';
import { createClient } from '@/lib/supabase/client';
import type { Profile, ResortSettings } from '@/types/resort';

interface SiteHeaderProps {
  settings: ResortSettings;
  profile: Profile | null;
  transparentOnHero?: boolean;
}

export function SiteHeader({ settings, profile, transparentOnHero = false }: SiteHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isTransparent = transparentOnHero && !scrolled && !mobileOpen;

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setMobileOpen(false);
    router.push('/');
    router.refresh();
  }

  const leftLinks = [
    { href: '/#natural-spring', label: 'The Spring' },
    { href: '/cottages', label: 'Cottages' },
    { href: '/#experiences', label: 'Experiences' },
  ];

  const rightLinks = [
    { href: '/#rates-policies', label: 'Rates & Policies' },
    { href: '/walk-in', label: 'Walk-In Queue' },
    { href: '/#contact', label: 'Contact' },
  ];

  const allLinks = [...leftLinks, ...rightLinks];

  const statusDot =
    settings.operating_status === 'open'
      ? 'bg-emerald-400'
      : settings.operating_status === 'restricted'
        ? 'bg-amber-400'
        : 'bg-rose-400';

  const statusText =
    settings.operating_status === 'open'
      ? `Spring Open · ${settings.operating_hours_label}`
      : settings.operating_status === 'restricted'
        ? 'Restricted Spring Access — See Advisory'
        : 'Temporarily Closed — See Notice';

  return (
    <header className="no-print fixed inset-x-0 top-0 z-50">
      {/* Top Global Utility Bar (Banyan Tree #121113 -> Tampisaw #0E1A1C; hides on scroll on hero) */}
      <div
        className={`bg-utility text-white transition-all duration-300 ${
          scrolled && transparentOnHero ? '-mt-[46px] opacity-0 pointer-events-none' : 'mt-0 opacity-100'
        }`}
      >
        <div className="mx-auto flex h-[46px] max-w-[1440px] items-center justify-between px-5 lg:px-10 text-xs">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="font-display text-sm font-semibold tracking-[0.22em] uppercase text-cream"
            >
              TAMPISAW
            </Link>
            <span className="hidden sm:inline-flex items-center gap-2 text-[11px] tracking-[0.06em] text-white/75">
              <span className={`h-2 w-2 rounded-full ${statusDot}`} />
              <span>{statusText}</span>
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            {profile ? (
              <>
                <Link
                  href="/portal"
                  className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-white/85 hover:text-sand"
                >
                  <User className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">My Portal</span>
                </Link>
                {(profile.role === 'staff' || profile.role === 'admin') && (
                  <Link
                    href="/staff"
                    className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-sand hover:text-white"
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Reception Desk</span>
                  </Link>
                )}
                {profile.role === 'admin' && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-cream hover:text-sand"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Admin</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-cream px-3 py-1 text-[11px] font-semibold tracking-[0.06em] text-utility hover:bg-white cursor-pointer"
                >
                  <LogOut className="h-3 w-3" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <Link
                href={`/login?next=${encodeURIComponent(pathname || '/')}`}
                className="rounded-[8px] bg-cream px-4 py-1 text-[12px] font-medium tracking-[0.04em] text-utility transition hover:bg-white"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main Adaptive Header: Transparent centered crest at top -> Solid white 70px w/ flush sand CTA on scroll */}
      <nav
        aria-label="Primary Navigation"
        className={`transition-all duration-300 ${
          isTransparent
            ? 'border-b border-white/25 bg-transparent text-white'
            : 'border-b border-stone-line bg-white text-teal-deep'
        }`}
      >
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between pl-5 lg:pl-10 pr-0">
          {isTransparent ? (
            /* Symmetric Banyan Homepage Top State */
            <div className="flex w-full items-center justify-between pr-5 lg:pr-10">
              <div className="hidden lg:flex items-center gap-8">
                {leftLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="font-display text-[14px] font-medium uppercase tracking-[0.14em] text-white/95 hover:text-sand transition"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>

              <Link href="/" className="flex items-center gap-2.5">
                <TampisawCrest className="h-9 w-9" color="#FFFFFF" />
                <div className="leading-none">
                  <span className="block font-display text-[18px] font-semibold uppercase tracking-[0.22em]">
                    Tampisaw
                  </span>
                  <span className="block text-[9px] uppercase tracking-[0.24em] text-white/75 mt-0.5">
                    Natural Spring Resort
                  </span>
                </div>
              </Link>

              <div className="hidden lg:flex items-center gap-8">
                {rightLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="font-display text-[14px] font-medium uppercase tracking-[0.14em] text-white/95 hover:text-sand transition"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>

              <button
                type="button"
                aria-label="Toggle menu"
                onClick={() => setMobileOpen((v) => !v)}
                className="lg:hidden p-2 text-white cursor-pointer"
              >
                {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          ) : (
            /* Solid White Sticky / Inner-Page State with Flush Full-Height #B89F7D CTA */
            <>
              <Link href="/" className="flex items-center gap-2.5 shrink-0">
                <TampisawCrest className="h-9 w-9" color="#0A2E33" />
                <div className="leading-none">
                  <span className="block font-display text-[17px] font-semibold uppercase tracking-[0.22em] text-teal-deep">
                    Tampisaw
                  </span>
                  <span className="block text-[9px] uppercase tracking-[0.22em] text-teal-deep/65 mt-0.5">
                    Natural Spring
                  </span>
                </div>
              </Link>

              <div className="hidden lg:flex items-center gap-7">
                {allLinks.map((link) => {
                  const active = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={`font-display text-[13.5px] font-semibold uppercase tracking-[0.14em] transition ${
                        active ? 'text-sand-dark' : 'text-teal-deep hover:text-sand-dark'
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </div>

              <div className="flex h-full items-center">
                <Link
                  href="/reserve"
                  className="hidden sm:inline-flex h-full items-center justify-center bg-sand px-7 font-display text-[14px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-sand-dark"
                >
                  Reserve Now
                </Link>
                <button
                  type="button"
                  aria-label="Toggle menu"
                  onClick={() => setMobileOpen((v) => !v)}
                  className="lg:hidden px-4 text-teal-deep cursor-pointer"
                >
                  {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-stone-line bg-white px-6 py-6 text-teal-deep">
            <div className="flex flex-col gap-4">
              {allLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="font-display text-[16px] font-semibold uppercase tracking-[0.14em] border-b border-stone-line/60 pb-2.5"
                >
                  {link.label}
                </Link>
              ))}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <Link
                  href="/walk-in"
                  onClick={() => setMobileOpen(false)}
                  className="btn-outline-sand text-center !px-3 !py-2.5 !text-[12px]"
                >
                  Walk-in Queue
                </Link>
                <Link
                  href="/reserve"
                  onClick={() => setMobileOpen(false)}
                  className="btn-sand text-center !px-3 !py-2.5 !text-[12px]"
                >
                  Reserve Now
                </Link>
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
