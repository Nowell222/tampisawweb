'use client';

import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, Filter, RotateCcw, Users } from 'lucide-react';
import { CottageCard } from '@/components/CottageCard';
import { createClient } from '@/lib/supabase/client';
import {
  findApplicableCottageRate,
  formatTime12h,
  getTodayManilaISO,
  resolveSeasonForDate,
} from '@/lib/pricing';
import type {
  Cottage,
  CottageAvailabilityRow,
  CottageRateRule,
  SpecialDate,
  TimeSession,
} from '@/types/resort';

interface CottageCatalogueClientProps {
  cottages: Cottage[];
  sessions: TimeSession[];
  specialDates: SpecialDate[];
  cottageRules: CottageRateRule[];
  initialCategory?: string;
}

export function CottageCatalogueClient({
  cottages,
  sessions,
  specialDates,
  cottageRules,
  initialCategory = 'All',
}: CottageCatalogueClientProps) {
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [minCapacity, setMinCapacity] = useState<number>(1);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const [checkDate, setCheckDate] = useState(() => getTodayManilaISO());
  const [checkSessionId, setCheckSessionId] = useState<number>(() => sessions[0]?.id ?? 1);
  const [availability, setAvailability] = useState<Record<number, CottageAvailabilityRow>>({});
  const [loadingAvail, setLoadingAvail] = useState(false);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(cottages.map((c) => c.category)))],
    [cottages]
  );

  const allAmenities = useMemo(
    () => Array.from(new Set(cottages.flatMap((c) => c.amenities))).sort(),
    [cottages]
  );

  useEffect(() => {
    let active = true;
    async function loadAvailability() {
      setLoadingAvail(true);
      const supabase = createClient();
      const { data } = await supabase.rpc('get_cottage_availability', {
        p_visit_date: checkDate,
        p_session_id: checkSessionId,
      });
      if (!active) return;
      const map: Record<number, CottageAvailabilityRow> = {};
      for (const row of (data ?? []) as CottageAvailabilityRow[]) {
        map[row.cottage_id] = row;
      }
      setAvailability(map);
      setLoadingAvail(false);
    }
    loadAvailability();
    return () => {
      active = false;
    };
  }, [checkDate, checkSessionId]);

  const { seasonType, seasonLabel } = resolveSeasonForDate(checkDate, specialDates);

  function toggleAmenity(am: string) {
    setSelectedAmenities((prev) =>
      prev.includes(am) ? prev.filter((item) => item !== am) : [...prev, am]
    );
  }

  function resetFilters() {
    setSelectedCategory('All');
    setMinCapacity(1);
    setSelectedAmenities([]);
    setOnlyAvailable(false);
  }

  const filtered = useMemo(() => {
    return cottages.filter((c) => {
      if (selectedCategory !== 'All' && c.category !== selectedCategory) return false;
      if (c.max_capacity < minCapacity) return false;
      if (selectedAmenities.length > 0 && !selectedAmenities.every((a) => c.amenities.includes(a))) {
        return false;
      }
      if (onlyAvailable) {
        const av = availability[c.id];
        if (av && !av.is_available) return false;
      }
      return true;
    });
  }, [cottages, selectedCategory, minCapacity, selectedAmenities, onlyAvailable, availability]);

  function getPriceFor(cottageId: number) {
    const rule = findApplicableCottageRate(
      cottageId,
      checkSessionId,
      checkDate,
      seasonType,
      cottageRules
    );
    return Number(rule?.amount ?? 0);
  }

  return (
    <div className="space-y-8">
      {/* Live Availability & Multi-Facet Filter Bar */}
      <div className="rounded-2xl border border-stone-line bg-white p-6 shadow-xs">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12 border-b border-stone-line pb-5">
          <div className="md:col-span-3">
            <label htmlFor="cat-date" className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1.5">
              <Calendar className="h-3.5 w-3.5 text-teal-booking" />
              Check Availability Date
            </label>
            <input
              id="cat-date"
              type="date"
              min={getTodayManilaISO()}
              value={checkDate}
              onChange={(e) => setCheckDate(e.target.value)}
              className="input-editorial"
            />
          </div>

          <div className="md:col-span-4">
            <label htmlFor="cat-session" className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1.5">
              <Clock className="h-3.5 w-3.5 text-teal-booking" />
              Time Session
            </label>
            <select
              id="cat-session"
              value={checkSessionId}
              onChange={(e) => setCheckSessionId(Number(e.target.value))}
              className="input-editorial"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({formatTime12h(s.start_time)}–{formatTime12h(s.end_time)})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="cat-capacity" className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1.5">
              <Users className="h-3.5 w-3.5 text-teal-booking" />
              Min Capacity
            </label>
            <select
              id="cat-capacity"
              value={minCapacity}
              onChange={(e) => setMinCapacity(Number(e.target.value))}
              className="input-editorial"
            >
              <option value={1}>Any Size</option>
              <option value={6}>6+ Guests</option>
              <option value={8}>8+ Guests</option>
              <option value={10}>10+ Guests</option>
              <option value={12}>12+ Guests</option>
            </select>
          </div>

          <div className="md:col-span-3 flex flex-col justify-end">
            <label className="flex items-center gap-2.5 rounded-xl border border-stone-line px-4 py-2.5 text-[13.5px] cursor-pointer hover:border-teal-booking">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="accent-teal-booking h-4 w-4"
              />
              <span>Available for slot only</span>
            </label>
          </div>
        </div>

        {/* Category Pills + Amenity Filters */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full border px-4 py-1.5 text-[12.5px] font-semibold transition cursor-pointer ${
                  selectedCategory === cat
                    ? 'border-sand bg-sand text-white shadow-xs'
                    : 'border-stone-line bg-white text-teal-deep hover:border-teal-booking'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-[12.5px] text-teal-deep/70">
            <span>
              Pricing Basis: <strong className="text-teal-deep">{seasonLabel}</strong>
            </span>
            {(selectedCategory !== 'All' || minCapacity > 1 || selectedAmenities.length > 0 || onlyAvailable) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-sand hover:text-sand-dark cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 border-t border-stone-line/60 pt-4">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-teal-deep/70 mb-2.5">
            <Filter className="h-3.5 w-3.5 text-teal-booking" />
            Filter by Cottage Amenities
          </div>
          <div className="flex flex-wrap gap-2">
            {allAmenities.map((am) => {
              const active = selectedAmenities.includes(am);
              return (
                <button
                  key={am}
                  type="button"
                  onClick={() => toggleAmenity(am)}
                  className={`rounded-full border px-3 py-1 text-[12px] font-medium transition cursor-pointer ${
                    active
                      ? 'border-teal-deep bg-teal-deep text-white'
                      : 'border-stone-line bg-canvas/50 text-teal-deep hover:border-teal-booking'
                  }`}
                >
                  {am}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13.5px] text-teal-deep/75">
        <p>
          Showing <strong className="text-teal-deep">{filtered.length}</strong> of {cottages.length}{' '}
          cottages {loadingAvail ? '· Checking live availability...' : '· Live public availability synced'}
        </p>
        <p className="text-[12px]">Public view displays availability only; no private guest records shown.</p>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-stone-line bg-white p-12 text-center shadow-xs">
          <p className="font-display text-2xl font-semibold text-teal-deep">No cottages match your selected filters.</p>
          <p className="mt-2 text-[14px] text-teal-deep/70">
            Try switching the time session, lowering minimum capacity, or clearing amenity filters.
          </p>
          <button type="button" onClick={resetFilters} className="btn-outline-sand mt-6">
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => {
            const av = availability[c.id];
            return (
              <CottageCard
                key={c.id}
                cottage={c}
                startingPrice={getPriceFor(c.id)}
                availabilityLabel={av ? { isAvailable: av.is_available, reason: av.unavailable_reason } : null}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
