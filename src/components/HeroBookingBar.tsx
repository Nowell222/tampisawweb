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
}

export function HeroBookingBar({ sessions, categories, cottages }: HeroBookingBarProps) {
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
    router.push(mode === 'reserve' ? `/reserve?${qs.toString()}` : `/walk-in?${qs.toString()}`);
  }

  return (
    <section aria-label="Quick Reservation and Walk-In Bar" className="relative z-30 bg-white border-b border-stone-line">
      {/* Subtle 2-mode switch bar */}
      <div className="mx-auto max-w-[1440px] border-b border-stone-line/60 px-6 lg:px-10">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setMode('reserve')}
            className={`py-3 font-display text-[13px] font-semibold uppercase tracking-[0.16em] border-b-2 transition cursor-pointer ${
              mode === 'reserve'
                ? 'border-sand text-teal-deep'
                : 'border-transparent text-teal-deep/55 hover:text-teal-deep'
            }`}
          >
            Advance Cottage Reservation
          </button>
          <button
            type="button"
            onClick={() => setMode('walkin')}
            className={`py-3 font-display text-[13px] font-semibold uppercase tracking-[0.16em] border-b-2 transition cursor-pointer ${
              mode === 'walkin'
                ? 'border-sand text-teal-deep'
                : 'border-transparent text-teal-deep/55 hover:text-teal-deep'
            }`}
          >
            Walk-In Pre-Registration (Queue)
          </button>
        </div>
      </div>

      {/* Banyan Tree Flush Horizontal Booking Bar */}
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex max-w-[1440px] flex-col lg:flex-row lg:items-stretch"
      >
        <div className="grid flex-1 grid-cols-1 gap-5 px-6 py-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7 lg:px-10 lg:py-4">
          {/* 1. Visit Date */}
          <div className="flex flex-col justify-center">
            <label
              htmlFor="bar-date"
              className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-teal-deep/60"
            >
              <Calendar className="h-3.5 w-3.5 text-sand-dark" />
              Visit Date
            </label>
            <input
              id="bar-date"
              type="date"
              min={getTodayManilaISO()}
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
              className="input-underline mt-1"
              required
            />
          </div>

          {/* 2. Session */}
          <div className="flex flex-col justify-center">
            <label
              htmlFor="bar-session"
              className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-teal-deep/60"
            >
              <Clock className="h-3.5 w-3.5 text-sand-dark" />
              Time Session
            </label>
            <select
              id="bar-session"
              value={sessionId}
              onChange={(e) => setSessionId(Number(e.target.value))}
              className="input-underline mt-1 bg-transparent cursor-pointer"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({formatTime12h(s.start_time)}–{formatTime12h(s.end_time)})
                </option>
              ))}
            </select>
          </div>

          {/* 3. Guests Breakdown Popover */}
          <div className="relative flex flex-col justify-center">
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-teal-deep/60">
              <Users className="h-3.5 w-3.5 text-sand-dark" />
              Guests
            </span>
            <button
              type="button"
              onClick={() => setGuestPopoverOpen((v) => !v)}
              className="input-underline mt-1 flex items-center justify-between text-left cursor-pointer"
            >
              <span>
                {totalGuests} {totalGuests === 1 ? 'Guest' : 'Guests'} (
                {categories
                  .filter((c) => (counts[c.code] ?? 0) > 0)
                  .map((c) => `${counts[c.code]} ${c.name.split(' ')[0]}`)
                  .join(', ')}
                )
              </span>
              <ChevronDown className="h-4 w-4 text-teal-deep/60 shrink-0" />
            </button>

            {guestPopoverOpen && (
              <div className="absolute left-0 top-full z-40 mt-2 w-80 border border-stone-line bg-white p-5">
                <div className="mb-3 flex items-center justify-between border-b border-stone-line pb-2">
                  <span className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
                    Guest Breakdown
                  </span>
                  <button
                    type="button"
                    onClick={() => setGuestPopoverOpen(false)}
                    className="text-xs uppercase tracking-[0.12em] text-sand-dark hover:text-teal-deep cursor-pointer"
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
                          className="flex h-7 w-7 items-center justify-center border border-stone-line text-teal-deep hover:border-teal-deep cursor-pointer"
                          aria-label={`Decrease ${cat.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-5 text-center text-sm font-medium">
                          {counts[cat.code] ?? 0}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustCount(cat.code, 1)}
                          className="flex h-7 w-7 items-center justify-center border border-stone-line text-teal-deep hover:border-teal-deep cursor-pointer"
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
          <div className="flex flex-col justify-center">
            <label
              htmlFor="bar-cottage"
              className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-teal-deep/60"
            >
              <Home className="h-3.5 w-3.5 text-sand-dark" />
              {mode === 'reserve' ? 'Cottage Preference' : 'Optional Cottage'}
            </label>
            <select
              id="bar-cottage"
              value={cottageId}
              onChange={(e) => setCottageId(e.target.value)}
              className="input-underline mt-1 bg-transparent cursor-pointer"
            >
              <option value="">Any Available Cottage</option>
              {cottages.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Up to {c.max_capacity})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Flush Full-Height #B89F7D CTA Button */}
        <button
          type="submit"
          className="bg-sand px-9 py-5 lg:py-0 lg:min-w-[230px] font-display text-[14px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-sand-dark cursor-pointer"
        >
          {mode === 'reserve' ? 'Check Availability' : 'Get Queue Reference'}
        </button>
      </form>
    </section>
  );
}
