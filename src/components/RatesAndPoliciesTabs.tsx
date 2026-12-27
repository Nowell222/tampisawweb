'use client';

import { useState } from 'react';
import { ShieldAlert, CreditCard, Info } from 'lucide-react';
import { formatPHP, formatTime12h } from '@/lib/pricing';
import type {
  AdmissionRateRule,
  Cottage,
  CottageRateRule,
  GuestCategory,
  ResortSettings,
  SeasonType,
  TimeSession,
} from '@/types/resort';

interface RatesAndPoliciesTabsProps {
  settings: ResortSettings;
  categories: GuestCategory[];
  sessions: TimeSession[];
  admissionRules: AdmissionRateRule[];
  cottages: Cottage[];
  cottageRules: CottageRateRule[];
  embedded?: boolean;
}

type MainTab = 'entrance' | 'cottages' | 'policies' | 'payments';

export function RatesAndPoliciesTabs({
  settings,
  categories,
  sessions,
  admissionRules,
  cottages,
  cottageRules,
  embedded = false,
}: RatesAndPoliciesTabsProps) {
  const [tab, setTab] = useState<MainTab>('entrance');
  const [season, setSeason] = useState<SeasonType>('regular');

  const uniqueCottageCategories = Array.from(new Set(cottages.map((c) => c.category)));

  function getAdmissionAmount(catId: number, sessionId: number) {
    const exact = admissionRules.find(
      (r) => r.category_id === catId && r.session_id === sessionId && r.season_type === season
    );
    const fallback = admissionRules.find(
      (r) => r.category_id === catId && r.session_id === sessionId && r.season_type === 'regular'
    );
    return Number((exact ?? fallback)?.amount ?? 0);
  }

  function getCategoryCottageRange(catName: string, sessionId: number) {
    const catCottages = cottages.filter((c) => c.category === catName);
    const prices = catCottages
      .map((c) => {
        const rule =
          cottageRules.find(
            (r) => r.cottage_id === c.id && r.session_id === sessionId && r.season_type === season
          ) ??
          cottageRules.find(
            (r) => r.cottage_id === c.id && r.session_id === sessionId && r.season_type === 'regular'
          );
        return rule ? Number(rule.amount) : null;
      })
      .filter((v): v is number => v !== null);
    if (prices.length === 0) return '—';
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return min === max ? formatPHP(min) : `${formatPHP(min)} – ${formatPHP(max)}`;
  }

  return (
    <section
      id="rates-policies"
      className={
        embedded
          ? 'rounded-2xl border border-stone-line bg-white py-8 shadow-xs'
          : 'border-y border-stone-line bg-white py-20'
      }
    >
      <div className={embedded ? 'px-5 sm:px-7' : 'mx-auto max-w-[1320px] px-6 lg:px-12'}>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
            Live Resort Configuration · {settings.currency}
          </p>
          <h2 className="mt-2 font-display text-[32px] sm:text-[40px] font-semibold leading-tight text-teal-deep">
            Rates, Sessions &amp; Policies
          </h2>
          <p className="mt-3 text-[14.5px] text-teal-deep/75">
            All published rates come directly from our active pricing engine. Final walk-in charges
            are verified by reception staff based on actual check-in time and confirmed headcount.
          </p>
        </div>

        {/* Light Segmented Pill Switcher */}
        <div className="mt-9 flex justify-center">
          <div className="inline-flex flex-wrap justify-center gap-1.5 rounded-full border border-stone-line bg-canvas p-1.5">
            {(
              [
                { id: 'entrance', label: 'Entrance Rates' },
                { id: 'cottages', label: 'Cottage Rates' },
                { id: 'policies', label: 'Safety & Policies' },
                { id: 'payments', label: 'Payment Methods' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-full px-5 py-2 text-[13.5px] font-semibold transition cursor-pointer ${
                  tab === item.id
                    ? 'bg-teal-deep text-white shadow-xs'
                    : 'text-teal-deep/70 hover:text-teal-deep'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Season Selector Pills for Rate Tabs */}
        {(tab === 'entrance' || tab === 'cottages') && (
          <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'regular', label: 'Regular Weekday' },
                  { id: 'weekend', label: 'Weekend (Sat–Sun)' },
                  { id: 'peak', label: 'Peak / Holiday' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSeason(s.id)}
                  className={`rounded-full border px-4 py-1.5 text-[12.5px] font-semibold transition cursor-pointer ${
                    season === s.id
                      ? 'border-sand bg-sand text-white shadow-xs'
                      : 'border-stone-line bg-canvas/60 text-teal-deep/80 hover:border-teal-booking'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <p className="text-[13px] text-teal-deep/70">
              Advance Reservation Deposit:{' '}
              <strong className="text-teal-booking">{settings.deposit_percent}%</strong> · Temporary Hold:{' '}
              <strong className="text-teal-booking">{settings.hold_expiry_minutes} mins</strong>
            </p>
          </div>
        )}

        {/* TAB 1: ENTRANCE RATES */}
        {tab === 'entrance' && (
          <div className="mt-6 overflow-x-auto rounded-2xl border border-stone-line bg-white shadow-xs">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="bg-teal-deep text-white">
                  <th className="p-4 text-[12px] font-semibold uppercase tracking-[0.08em]">
                    Guest Category
                  </th>
                  {sessions.map((s) => (
                    <th key={s.id} className="p-4">
                      <span className="block text-[12px] font-semibold uppercase tracking-[0.08em]">
                        {s.name}
                      </span>
                      <span className="block text-[11px] font-normal text-white/70 mt-0.5">
                        {formatTime12h(s.start_time)} – {formatTime12h(s.end_time)} ({s.duration_hours}h)
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-line/80 text-[14px]">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-cream/50 transition-colors">
                    <td className="p-4">
                      <span className="block font-semibold text-teal-deep">{cat.name}</span>
                      <span className="block text-[12px] text-teal-deep/65">
                        {cat.age_rule}
                        {cat.requires_proof ? ' · Original ID verified at desk' : ''}
                      </span>
                    </td>
                    {sessions.map((s) => {
                      const amt = getAdmissionAmount(cat.id, s.id);
                      return (
                        <td key={s.id} className="p-4 font-semibold text-teal-deep">
                          {amt === 0 ? (
                            <span className="inline-flex rounded-full bg-cream px-2.5 py-0.5 text-[12px] text-teal-booking">
                              Complimentary
                            </span>
                          ) : (
                            formatPHP(amt)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: COTTAGE RATES */}
        {tab === 'cottages' && (
          <div className="mt-6 overflow-x-auto rounded-2xl border border-stone-line bg-white shadow-xs">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="bg-teal-deep text-white">
                  <th className="p-4 text-[12px] font-semibold uppercase tracking-[0.08em]">
                    Cottage Collection
                  </th>
                  {sessions.map((s) => (
                    <th key={s.id} className="p-4">
                      <span className="block text-[12px] font-semibold uppercase tracking-[0.08em]">
                        {s.name}
                      </span>
                      <span className="block text-[11px] font-normal text-white/70 mt-0.5">
                        {formatTime12h(s.start_time)} – {formatTime12h(s.end_time)}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-line/80 text-[14px]">
                {uniqueCottageCategories.map((catName) => {
                  const sample = cottages.find((c) => c.category === catName);
                  return (
                    <tr key={catName} className="hover:bg-cream/50 transition-colors">
                      <td className="p-4">
                        <span className="block font-semibold text-teal-deep">{catName}</span>
                        <span className="block text-[12px] text-teal-deep/65">
                          Up to {sample?.max_capacity ?? 6} guests · {sample?.zone}
                        </span>
                      </td>
                      {sessions.map((s) => (
                        <td key={s.id} className="p-4 font-semibold text-teal-deep">
                          {getCategoryCottageRange(catName, s.id)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="flex items-center gap-2 border-t border-stone-line bg-cream/60 px-4 py-3 text-[12.5px] text-teal-deep/75">
              <Info className="h-4 w-4 text-teal-booking shrink-0" />
              Cottage rental covers the pavilion/cabana space only; entrance admission is calculated transparently per guest category.
            </div>
          </div>
        )}

        {/* TAB 3: SAFETY & POLICIES */}
        {tab === 'policies' && (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-stone-line bg-canvas/55 p-6">
              <h3 className="flex items-center gap-2 font-display text-[20px] font-semibold text-teal-deep">
                <ShieldAlert className="h-5 w-5 text-sand" />
                Natural-Water Pool Safety Rules
              </h3>
              <ul className="mt-4 space-y-3 text-[14px] text-teal-deep/85">
                {settings.safety_rules.map((rule, idx) => (
                  <li key={idx} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-deep text-[11px] font-semibold text-white">
                      {idx + 1}
                    </span>
                    <span className="pt-0.5">{rule}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              {[
                { title: 'Cancellation & Refunds', body: settings.policy_cancellation },
                { title: 'Rescheduling', body: settings.policy_rescheduling },
                { title: 'No-Show Policy', body: settings.policy_noshow },
                { title: 'Outside Food & Beverages', body: settings.policy_outside_food },
                { title: 'Senior Citizen & PWD Discounts', body: settings.policy_discounts },
              ].map((p) => (
                <div key={p.title} className="rounded-2xl border border-stone-line bg-canvas/55 p-5">
                  <h4 className="text-[14px] font-semibold text-teal-booking">{p.title}</h4>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-teal-deep/80">{p.body}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: PAYMENT METHODS */}
        {tab === 'payments' && (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {settings.enabled_payment_methods.map((method) => {
              const info = settings.payment_instructions?.[method] ?? {};
              return (
                <div key={method} className="rounded-2xl border border-stone-line bg-canvas/55 p-6">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-teal-booking shadow-2xs">
                      <CreditCard className="h-4 w-4" />
                    </div>
                    <h3 className="font-display text-[20px] font-semibold capitalize text-teal-deep">
                      {method.replaceAll('_', ' ')}
                    </h3>
                  </div>
                  {info.bank_name && (
                    <p className="mt-3 text-[14px] text-teal-deep">
                      <strong>Bank:</strong> {info.bank_name}
                    </p>
                  )}
                  {info.account_name && (
                    <p className="mt-1 text-[14px] text-teal-deep">
                      <strong>Account Name:</strong> {info.account_name}
                    </p>
                  )}
                  {info.account_number && (
                    <p className="mt-1 text-[14px] text-teal-deep">
                      <strong>Account / Mobile No.:</strong> {info.account_number}
                    </p>
                  )}
                  {info.note && (
                    <p className="mt-2.5 text-[13.5px] leading-relaxed text-teal-deep/75">
                      {info.note}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
