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
    const onScroll = () => setScrolled(window.scrollY > 40);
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

  const firstName = profile
    ? (profile.full_name || profile.email || 'Account').split(' ')[0]
    : null;

  const navLinks = [
    { href: '/#natural-spring', label: 'The Spring' },
    { href: '/cottages', label: 'Cottages' },
    { href: '/#rates-policies', label: 'Rates & Policies' },
    ...(!profile ? [{ href: '/walk-in', label: 'Walk-In Queue' }] : []),
    { href: '/#contact', label: 'Contact' },
  ];

  const statusDot =
    settings.operating_status === 'open'
      ? 'bg-emerald-400'
      : settings.operating_status === 'restricted'
        ? 'bg-amber-400'
        : 'bg-rose-400';

  const statusText =
    settings.operating_status === 'open'
      ? 'Spring Open'
      : settings.operating_status === 'restricted'
        ? 'Restricted'
        : 'Closed';

  return (
    <header className="no-print fixed inset-x-0 top-0 z-50">
      <nav
        aria-label="Primary Navigation"
        className={`h-[76px] transition-all duration-300 ${
          isTransparent
            ? 'border-b border-white/15 bg-[#102420]/50 text-white backdrop-blur-md'
            : 'border-b border-stone-line bg-white/95 text-teal-deep shadow-xs backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-5 lg:px-10">
          {/* Left: Brand Emblem + Inline Live Spring Status Pill */}
          <div className="flex items-center gap-3.5 shrink-0">
            <Link href="/" className="flex items-center gap-2.5">
              <TampisawCrest
                className="h-9 w-9 shrink-0"
                color={isTransparent ? '#FFFFFF' : '#16302B'}
              />
              <div className="leading-none">
                <span className="block font-display text-[20px] font-semibold tracking-tight">
                  Tampisaw
                </span>
                <span
                  className={`block text-[10px] font-medium mt-0.5 ${
                    isTransparent ? 'text-white/75' : 'text-teal-deep/60'
                  }`}
                >
                  Natural Spring Resort
                </span>
              </div>
            </Link>

            <span
              className={`hidden xl:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                isTransparent
                  ? 'border-white/20 bg-white/10 text-white/90'
                  : 'border-stone-line bg-cream text-teal-deep'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${statusDot}`} />
              <span>{statusText}</span>
            </span>
          </div>

          {/* Center: Clean Title-Case Navigation Links */}
          <div className="hidden lg:flex items-center gap-6">
            {navLinks.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-[13.5px] font-medium transition ${
                    active
                      ? 'text-sand'
                      : isTransparent
                        ? 'text-white/90 hover:text-white'
                        : 'text-teal-deep/85 hover:text-sand'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          {/* Right: Auth/Role Links + Spaced Rounded Pill Reserve CTA */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {profile ? (
              <div className="hidden sm:flex items-center gap-2.5">
                <Link
                  href="/portal"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition ${
                    pathname === '/portal'
                      ? isTransparent
                        ? 'bg-white/20 text-white'
                        : 'bg-cream text-teal-booking'
                      : isTransparent
                        ? 'text-white/95 hover:bg-white/10'
                        : 'text-teal-deep/85 hover:bg-cream'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Hi, {firstName}</span>
                  <span className="md:hidden">Portal</span>
                </Link>
                {(profile.role === 'staff' || profile.role === 'admin') && (
                  <Link
                    href="/staff"
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12.5px] font-medium transition ${
                      isTransparent
                        ? 'text-amber-200 hover:bg-white/10'
                        : 'text-teal-booking hover:bg-cream'
                    }`}
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Desk</span>
                  </Link>
                )}
                {profile.role === 'admin' && (
                  <Link
                    href="/admin"
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12.5px] font-medium transition ${
                      isTransparent
                        ? 'text-white/90 hover:bg-white/10'
                        : 'text-teal-deep/85 hover:bg-cream'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Admin</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                    isTransparent
                      ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                      : 'border-stone-line bg-canvas text-teal-deep hover:bg-cream'
                  }`}
                >
                  <LogOut className="h-3 w-3" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <Link
                href={`/login?next=${encodeURIComponent(pathname || '/')}`}
                className={`hidden sm:inline-flex items-center rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
                  isTransparent
                    ? 'text-white/95 hover:bg-white/10'
                    : 'text-teal-deep hover:bg-cream'
                }`}
              >
                Sign In
              </Link>
            )}

            <Link href="/reserve" className="hidden sm:inline-flex btn-sand !py-2 !px-5 !text-[13px]">
              Reserve Now
            </Link>

            <button
              type="button"
              aria-label="Toggle menu"
              onClick={() => setMobileOpen((v) => !v)}
              className={`lg:hidden rounded-full p-2 transition cursor-pointer ${
                isTransparent ? 'text-white hover:bg-white/10' : 'text-teal-deep hover:bg-cream'
              }`}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-stone-line bg-white px-5 py-5 text-teal-deep shadow-lg">
            <div className="flex flex-col gap-1.5">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-[15px] font-medium text-teal-deep hover:bg-cream transition"
                >
                  {link.label}
                </Link>
              ))}

              <div className="my-2 border-t border-stone-line" />

              {profile ? (
                <div className="flex flex-wrap gap-2 px-1 pb-2">
                  <Link
                    href="/portal"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3.5 py-1.5 text-[13px] font-medium text-teal-deep"
                  >
                    <User className="h-3.5 w-3.5" /> My Portal
                  </Link>
                  {(profile.role === 'staff' || profile.role === 'admin') && (
                    <Link
                      href="/staff"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3.5 py-1.5 text-[13px] font-medium text-teal-booking"
                    >
                      <ClipboardList className="h-3.5 w-3.5" /> Desk
                    </Link>
                  )}
                  {profile.role === 'admin' && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3.5 py-1.5 text-[13px] font-medium text-teal-deep"
                    >
                      <Shield className="h-3.5 w-3.5" /> Admin
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1.5 rounded-full border border-stone-line px-3.5 py-1.5 text-[13px] font-medium text-teal-deep cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              ) : (
                <Link
                  href={`/login?next=${encodeURIComponent(pathname || '/')}`}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-[15px] font-medium text-teal-booking hover:bg-cream transition"
                >
                  Sign In / Create Account
                </Link>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2">
                {profile ? (
                  <Link
                    href="/portal"
                    onClick={() => setMobileOpen(false)}
                    className="btn-outline-sand text-center !px-3 !py-2.5 !text-[13px]"
                  >
                    My Portal
                  </Link>
                ) : (
                  <Link
                    href="/walk-in"
                    onClick={() => setMobileOpen(false)}
                    className="btn-outline-sand text-center !px-3 !py-2.5 !text-[13px]"
                  >
                    Walk-in Queue
                  </Link>
                )}
                <Link
                  href="/reserve"
                  onClick={() => setMobileOpen(false)}
                  className="btn-sand text-center !px-3 !py-2.5 !text-[13px]"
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
