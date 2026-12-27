'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Calendar, ChevronDown, Clock, Home, Minus, Plus, Users } from 'lucide-react';
import { formatTime12h, getTodayManilaISO } from '@/lib/pricing';
import type { Cottage, GuestCategory, TimeSession } from '@/types/resort';

interface HeroBookingBarProps {
  sessions: TimeSession[];
  categories: GuestCategory[];
  cottages: Cottage[];
  isLoggedIn?: boolean;
}

export function HeroBookingBar({
  sessions,
  categories,
  cottages,
  isLoggedIn = false,
}: HeroBookingBarProps) {
  const router = useRouter();
  const [mode, setMode] = useState<'reserve' | 'walkin'>('reserve');
  const [visitDate, setVisitDate] = useState(() => getTodayManilaISO());
  const [sessionId, setSessionId] = useState<number>(() => sessions[0]?.id ?? 1);
  const [cottageId, setCottageId] = useState<string>('');
  const [guestPopoverOpen, setGuestPopoverOpen] = useState(false);

  const [counts, setCounts] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const c of categories) {
      init[c.code] = c.code === 'adult' ? 2 : 0;
    }
    return init;
  });

  const totalGuests = Object.values(counts).reduce((sum, n) => sum + n, 0);

  function adjustCount(code: string, delta: number) {
    setCounts((prev) => {
      const nextVal = Math.max(0, Math.min(30, (prev[code] ?? 0) + delta));
      const updated = { ...prev, [code]: nextVal };
      const sum = Object.values(updated).reduce((a, b) => a + b, 0);
      if (sum === 0) return prev;
      return updated;
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const qs = new URLSearchParams();
    qs.set('date', visitDate);
    qs.set('session', String(sessionId));
    for (const [k, v] of Object.entries(counts)) {
      if (v > 0) qs.set(`g_${k}`, String(v));
    }
    if (cottageId) qs.set('cottage', cottageId);
    const target = isLoggedIn || mode === 'reserve' ? '/reserve' : '/walk-in';
    router.push(`${target}?${qs.toString()}`);
  }

  return (
    <section
      aria-label="Quick Reservation and Walk-In Bar"
      className="relative z-30 mx-auto -mt-16 max-w-6xl px-4 sm:px-6"
    >
      <div className="rounded-2xl border border-stone-line bg-white p-5 sm:p-6 shadow-xl">
        {/* Segmented Pill Mode Switcher (or locked label when logged in) */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          {isLoggedIn ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-stone-line bg-cream px-4 py-1.5 text-[13px] font-semibold text-teal-deep">
              <span>Advance Cottage Reservation</span>
            </div>
          ) : (
            <div className="inline-flex rounded-full border border-stone-line bg-canvas p-1">
              <button
                type="button"
                onClick={() => setMode('reserve')}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition cursor-pointer ${
                  mode === 'reserve'
                    ? 'bg-teal-deep text-white shadow-xs'
                    : 'text-teal-deep/70 hover:text-teal-deep'
                }`}
              >
                Advance Reservation
              </button>
              <button
                type="button"
                onClick={() => setMode('walkin')}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition cursor-pointer ${
                  mode === 'walkin'
                    ? 'bg-teal-deep text-white shadow-xs'
                    : 'text-teal-deep/70 hover:text-teal-deep'
                }`}
              >
                Walk-In Queue
              </button>
            </div>
          )}

          <p className="text-[12.5px] text-teal-deep/65">
            {isLoggedIn
              ? 'Book directly with live cottage availability and instant hold.'
              : mode === 'reserve'
                ? 'Lock a cottage slot online with live availability.'
                : 'Skip the paper queue — get a QR reference before arriving.'}
          </p>
        </div>

        {/* 4-Column Boxed Input Grid + Submit Pill */}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 items-end">
          {/* 1. Visit Date */}
          <div className="lg:col-span-2">
            <label
              htmlFor="bar-date"
              className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75"
            >
              <Calendar className="h-3.5 w-3.5 text-teal-booking" />
              Visit Date
            </label>
            <input
              id="bar-date"
              type="date"
              min={getTodayManilaISO()}
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
              className="input-editorial"
              required
            />
          </div>

          {/* 2. Time Session */}
          <div className="lg:col-span-3">
            <label
              htmlFor="bar-session"
              className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75"
            >
              <Clock className="h-3.5 w-3.5 text-teal-booking" />
              Time Session
            </label>
            <select
              id="bar-session"
              value={sessionId}
              onChange={(e) => setSessionId(Number(e.target.value))}
              className="input-editorial cursor-pointer"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({formatTime12h(s.start_time)}–{formatTime12h(s.end_time)})
                </option>
              ))}
            </select>
          </div>

          {/* 3. Guests Breakdown Popover */}
          <div className="relative lg:col-span-3">
            <span className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75">
              <Users className="h-3.5 w-3.5 text-teal-booking" />
              Guests
            </span>
            <button
              type="button"
              onClick={() => setGuestPopoverOpen((v) => !v)}
              className="input-editorial flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="truncate">
                {totalGuests} {totalGuests === 1 ? 'Guest' : 'Guests'} ·{' '}
                {categories
                  .filter((c) => (counts[c.code] ?? 0) > 0)
                  .map((c) => `${counts[c.code]} ${c.name.split(' ')[0]}`)
                  .join(', ')}
              </span>
              <ChevronDown className="h-4 w-4 text-teal-deep/55 shrink-0" />
            </button>

            {guestPopoverOpen && (
              <div className="absolute left-0 top-full z-40 mt-2 w-80 rounded-2xl border border-stone-line bg-white p-5 shadow-xl">
                <div className="mb-3 flex items-center justify-between border-b border-stone-line pb-2.5">
                  <span className="text-[13px] font-semibold text-teal-deep">
                    Guest Breakdown
                  </span>
                  <button
                    type="button"
                    onClick={() => setGuestPopoverOpen(false)}
                    className="rounded-full bg-cream px-3 py-1 text-[12px] font-semibold text-teal-booking hover:bg-stone-line/50 cursor-pointer"
                  >
                    Done
                  </button>
                </div>
                <div className="space-y-3">
                  {categories.map((cat) => (
                    <div key={cat.id} className="flex items-center justify-between">
                      <div>
                        <p className="text-[13.5px] font-medium text-teal-deep">{cat.name}</p>
                        <p className="text-[11px] text-teal-deep/60">{cat.age_rule}</p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => adjustCount(cat.code, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-line text-teal-deep hover:border-teal-booking hover:bg-cream cursor-pointer"
                          aria-label={`Decrease ${cat.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-5 text-center text-sm font-semibold">
                          {counts[cat.code] ?? 0}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustCount(cat.code, 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-line text-teal-deep hover:border-teal-booking hover:bg-cream cursor-pointer"
                          aria-label={`Increase ${cat.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 4. Cottage Preference */}
          <div className="lg:col-span-2">
            <label
              htmlFor="bar-cottage"
              className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75"
            >
              <Home className="h-3.5 w-3.5 text-teal-booking" />
              {isLoggedIn || mode === 'reserve' ? 'Cottage' : 'Preferred'}
            </label>
            <select
              id="bar-cottage"
              value={cottageId}
              onChange={(e) => setCottageId(e.target.value)}
              className="input-editorial cursor-pointer"
            >
              <option value="">Any Available</option>
              {cottages.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Up to {c.max_capacity})
                </option>
              ))}
            </select>
          </div>

          {/* 5. Terracotta Submit Pill */}
          <div className="sm:col-span-2 lg:col-span-2">
            <button type="submit" className="btn-sand w-full !py-[0.72rem] !px-4 !text-[13px]">
              {isLoggedIn || mode === 'reserve' ? 'Check Availability' : 'Get Queue Pass'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
