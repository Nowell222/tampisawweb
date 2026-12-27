'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  CalendarCheck2,
  CalendarPlus,
  ClipboardList,
  Clock,
  CreditCard,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Plus,
  Shield,
  User,
} from 'lucide-react';
import { TampisawCrest } from '@/components/TampisawCrest';
import { createClient } from '@/lib/supabase/client';
import type { Profile, ResortSettings } from '@/types/resort';

export type CustomerNavKey =
  | 'overview'
  | 'reserve'
  | 'cottages'
  | 'reservations'
  | 'visits'
  | 'payments'
  | 'notifications'
  | 'rates'
  | 'profile';

interface CustomerAppShellProps {
  settings: ResortSettings;
  profile: Profile;
  title: string;
  subtitle?: string;
  unreadCount?: number;
  activeNav: CustomerNavKey;
  children: React.ReactNode;
}

export function CustomerAppShell({
  settings,
  profile,
  title,
  subtitle,
  unreadCount = 0,
  activeNav,
  children,
}: CustomerAppShellProps) {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/');
    router.refresh();
  }

  const displayName = profile.full_name || profile.email || 'Guest';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'G';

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

  const sidebarItems: Array<{
    key: CustomerNavKey;
    label: string;
    href: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { key: 'overview', label: 'Dashboard', href: '/portal', icon: LayoutDashboard },
    { key: 'reserve', label: 'Reserve Cottage', href: '/reserve', icon: CalendarPlus },
    { key: 'cottages', label: 'Cottages', href: '/cottages', icon: Home },
    { key: 'reservations', label: 'My Bookings', href: '/portal?tab=reservations', icon: CalendarCheck2 },
    { key: 'visits', label: 'Visit History', href: '/portal?tab=visits', icon: Clock },
    { key: 'payments', label: 'Payments & Receipts', href: '/portal?tab=payments', icon: CreditCard },
    {
      key: 'notifications',
      label: 'Notifications',
      href: '/portal?tab=notifications',
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { key: 'rates', label: 'Rates & Safety', href: '/portal?tab=rates', icon: FileText },
    { key: 'profile', label: 'My Profile', href: '/portal?tab=profile', icon: User },
  ];

  const isBookingsActive = ['reservations', 'visits', 'payments'].includes(activeNav);
  const isAccountActive = ['profile', 'notifications', 'rates'].includes(activeNav);

  return (
    <div className="min-h-screen bg-canvas text-teal-deep">
      {/* DESKTOP FIXED LEFT SIDEBAR */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-[256px] lg:flex-col bg-teal-deep text-white">
        {/* Brand Header */}
        <div className="border-b border-white/12 px-5 py-5">
          <Link href="/portal" className="flex items-center gap-3">
            <TampisawCrest className="h-9 w-9 shrink-0" color="#FFFFFF" />
            <div className="leading-none">
              <span className="block font-display text-[20px] font-semibold tracking-tight">
                Tampisaw
              </span>
              <span className="mt-0.5 block text-[10.5px] text-white/65">
                Natural Spring Resort
              </span>
            </div>
          </Link>

          <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-white/90">
            <span className={`h-2 w-2 rounded-full ${statusDot}`} />
            <span>{statusText}</span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Customer Navigation" className="flex-1 overflow-y-auto space-y-1 px-3 py-4">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] transition ${
                  active
                    ? 'bg-white/15 font-semibold text-white'
                    : 'text-white/75 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-semibold text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}

          {(profile.role === 'staff' || profile.role === 'admin') && (
            <div className="mt-4 border-t border-white/12 pt-4 space-y-1">
              <p className="px-3.5 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/45">
                Operations
              </p>
              <Link
                href="/staff"
                className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] text-amber-200 hover:bg-white/[0.08] transition"
              >
                <ClipboardList className="h-4 w-4 shrink-0" />
                <span>Reception Desk</span>
              </Link>
              {profile.role === 'admin' && (
                <Link
                  href="/admin"
                  className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] text-white/80 hover:bg-white/[0.08] hover:text-white transition"
                >
                  <Shield className="h-4 w-4 shrink-0" />
                  <span>Manager Admin</span>
                </Link>
              )}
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
      <div className="lg:pl-[256px] min-h-screen flex flex-col">
        {/* Sticky Top App Bar */}
        <header className="no-print sticky top-0 z-30 flex h-[60px] lg:h-[68px] items-center justify-between gap-3 border-b border-stone-line bg-white/95 px-4 lg:px-8 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href="/portal" className="lg:hidden shrink-0">
              <TampisawCrest className="h-8 w-8" color="#16302B" />
            </Link>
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
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-line bg-cream px-2.5 py-1 text-[11px] font-semibold text-teal-deep">
              <span className={`h-2 w-2 rounded-full ${statusDot}`} />
              <span>{statusText}</span>
            </span>

            <Link
              href="/portal?tab=notifications"
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-stone-line bg-white text-teal-deep hover:bg-cream transition"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-sand px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            {activeNav !== 'reserve' && (
              <Link
                href="/reserve"
                className="hidden lg:inline-flex btn-sand !py-2 !px-4 !text-[12.5px]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Reserve</span>
              </Link>
            )}
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* MOBILE FIXED BOTTOM TAB BAR */}
      <nav
        aria-label="Mobile Navigation"
        className="no-print lg:hidden fixed inset-x-0 bottom-0 z-40 h-16 border-t border-stone-line bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(22,48,43,0.06)]"
      >
        <div className="grid h-full grid-cols-5 items-center">
          <Link
            href="/portal"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold ${
              activeNav === 'overview' ? 'text-teal-deep' : 'text-teal-deep/55'
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
            <span>Home</span>
          </Link>

          <Link
            href="/cottages"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold ${
              activeNav === 'cottages' ? 'text-teal-deep' : 'text-teal-deep/55'
            }`}
          >
            <Home className="h-5 w-5" />
            <span>Cottages</span>
          </Link>

          <Link
            href="/reserve"
            className="flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold text-sand"
          >
            <span className="flex h-10 w-10 -mt-4 items-center justify-center rounded-full bg-sand text-white shadow-md ring-4 ring-white">
              <Plus className="h-5 w-5" />
            </span>
            <span>Book</span>
          </Link>

          <Link
            href="/portal?tab=reservations"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold ${
              isBookingsActive ? 'text-teal-deep' : 'text-teal-deep/55'
            }`}
          >
            <CalendarCheck2 className="h-5 w-5" />
            <span>Trips</span>
          </Link>

          <Link
            href="/portal?tab=profile"
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold ${
              isAccountActive ? 'text-teal-deep' : 'text-teal-deep/55'
            }`}
          >
            <span className="relative">
              <User className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-sand" />
              )}
            </span>
            <span>Account</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
