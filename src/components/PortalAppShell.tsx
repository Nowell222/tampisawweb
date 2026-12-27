'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LogOut, type LucideIcon } from 'lucide-react';
import { TampisawCrest } from '@/components/TampisawCrest';
import { createClient } from '@/lib/supabase/client';
import type { Profile, ResortSettings } from '@/types/resort';

export interface PortalSidebarItem {
  key: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export interface PortalBottomNavItem {
  key: string;
  label: string;
  icon: LucideIcon;
  activeKeys: string[];
  dot?: boolean;
  badge?: number;
}

export interface PortalOperationsLink {
  label: string;
  href: string;
  icon: LucideIcon;
  highlight?: boolean;
}

interface PortalAppShellProps {
  settings: ResortSettings;
  profile: Profile;
  roleBadge: string;
  title: string;
  subtitle?: string;
  sidebarItems: PortalSidebarItem[];
  bottomNavItems: PortalBottomNavItem[];
  operationsLinks: PortalOperationsLink[];
  activeKey: string;
  onSelectKey: (key: string) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export function PortalAppShell({
  settings,
  profile,
  roleBadge,
  title,
  subtitle,
  sidebarItems,
  bottomNavItems,
  operationsLinks,
  activeKey,
  onSelectKey,
  headerAction,
  children,
}: PortalAppShellProps) {
  const router = useRouter();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/');
    router.refresh();
  }

  const displayName = profile.full_name || profile.email || roleBadge;
  const initials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'S';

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
    <div className="min-h-screen bg-canvas text-teal-deep">
      {/* DESKTOP FIXED LEFT SIDEBAR */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-[256px] lg:flex-col bg-teal-deep text-white">
        {/* Brand Header */}
        <div className="border-b border-white/12 px-5 py-5">
          <button
            type="button"
            onClick={() => onSelectKey(sidebarItems[0]?.key ?? 'overview')}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <TampisawCrest className="h-9 w-9 shrink-0" color="#FFFFFF" />
            <div className="leading-none">
              <span className="block font-display text-[20px] font-semibold tracking-tight">
                Tampisaw
              </span>
              <span className="mt-0.5 block text-[10.5px] text-emerald-300/90 font-medium">
                {roleBadge}
              </span>
            </div>
          </button>

          <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-white/90">
            <span className={`h-2 w-2 rounded-full ${statusDot}`} />
            <span>{statusText}</span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav aria-label={`${roleBadge} Navigation`} className="flex-1 overflow-y-auto space-y-1 px-3 py-4">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = activeKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectKey(item.key)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition cursor-pointer ${
                  active
                    ? 'bg-white/15 font-semibold text-white'
                    : 'text-white/75 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-semibold text-white shrink-0">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </button>
            );
          })}

          {operationsLinks.length > 0 && (
            <div className="mt-4 border-t border-white/12 pt-4 space-y-1">
              <p className="px-3.5 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/45">
                Operations
              </p>
              {operationsLinks.map((op) => {
                const Icon = op.icon;
                return (
                  <Link
                    key={op.href}
                    href={op.href}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] transition ${
                      op.highlight
                        ? 'text-amber-200 hover:bg-white/[0.08]'
                        : 'text-white/80 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{op.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        {/* Bottom User Card */}
        <div className="border-t border-white/12 p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sand text-[13px] font-bold text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-semibold text-white">{displayName}</p>
              <p className="truncate text-[11.5px] text-white/60">{profile.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.06] py-2 text-[12.5px] font-semibold text-white/90 hover:bg-white/15 transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT COLUMN */}
      <div className="lg:pl-[256px] print:pl-0 min-h-screen flex flex-col">
        {/* Sticky Top App Bar */}
        <header className="no-print sticky top-0 z-30 flex h-[60px] lg:h-[68px] items-center justify-between gap-3 border-b border-stone-line bg-white/95 px-4 lg:px-8 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectKey(sidebarItems[0]?.key ?? 'overview')}
              className="lg:hidden shrink-0 cursor-pointer"
              aria-label={roleBadge}
            >
              <TampisawCrest className="h-8 w-8" color="#16302B" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-[19px] sm:text-[22px] font-semibold leading-tight text-teal-deep">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden lg:block truncate text-[12.5px] text-teal-deep/60">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-stone-line bg-cream px-2.5 py-1 text-[11px] font-semibold text-teal-deep">
              <span className={`h-2 w-2 rounded-full ${statusDot}`} />
              <span>{statusText}</span>
            </span>

            {headerAction}

            {/* Mobile Account Menu Toggle */}
            <div className="relative lg:hidden">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-expanded={accountMenuOpen}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-deep text-[12px] font-bold text-white shadow-xs cursor-pointer"
              >
                {initials}
              </button>

              {accountMenuOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close account menu"
                    onClick={() => setAccountMenuOpen(false)}
                    className="fixed inset-0 z-40 cursor-default"
                  />
                  <div className="absolute right-0 top-11 z-50 w-64 rounded-2xl border border-stone-line bg-white p-3 shadow-xl space-y-2">
                    <div className="border-b border-stone-line/70 px-2 pb-2.5">
                      <p className="truncate text-[13.5px] font-semibold text-teal-deep">
                        {displayName}
                      </p>
                      <p className="truncate text-[11.5px] text-teal-deep/60">{profile.email}</p>
                      <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-0.5 text-[10.5px] font-semibold text-teal-deep">
                        <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
                        {roleBadge} · {statusText}
                      </span>
                    </div>

                    {operationsLinks.length > 0 && (
                      <div className="space-y-1 border-b border-stone-line/70 pb-2">
                        {operationsLinks.map((op) => {
                          const Icon = op.icon;
                          return (
                            <Link
                              key={op.href}
                              href={op.href}
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-teal-deep hover:bg-cream transition"
                            >
                              <Icon className="h-4 w-4 text-teal-booking shrink-0" />
                              <span className="truncate">{op.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        handleSignOut();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-semibold text-[#8B2C2C] hover:bg-[#FBEAEA] transition cursor-pointer"
                    >
                      <LogOut className="h-4 w-4 shrink-0" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7 pb-24 lg:pb-10 print:max-w-none print:p-0">
          {children}
        </main>
      </div>

      {/* MOBILE FIXED BOTTOM TAB BAR */}
      <nav
        aria-label={`Mobile ${roleBadge} Navigation`}
        className="no-print lg:hidden fixed inset-x-0 bottom-0 z-40 h-16 border-t border-stone-line bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(22,48,43,0.06)]"
      >
        <div className="grid h-full grid-cols-5 items-center">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const active = item.activeKeys.includes(activeKey);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectKey(item.key)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold transition cursor-pointer ${
                  active ? 'text-teal-deep' : 'text-teal-deep/55'
                }`}
              >
                <span className="relative">
                  <Icon className={`h-5 w-5 ${active ? 'text-sand' : ''}`} />
                  {item.badge !== undefined && item.badge > 0 ? (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-sand px-1 text-[9.5px] font-bold text-white">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  ) : item.dot ? (
                    <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-sand" />
                  ) : null}
                </span>
                <span className="truncate max-w-full px-1">{item.label}</span>
                {active && (
                  <span className="absolute bottom-0 h-0.5 w-8 rounded-full bg-sand" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
