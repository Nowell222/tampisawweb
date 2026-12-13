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
}

type MainTab = 'entrance' | 'cottages' | 'policies' | 'payments';

export function RatesAndPoliciesTabs({
  settings,
  categories,
  sessions,
  admissionRules,
  cottages,
  cottageRules,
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
    <section id="rates-policies" className="bg-teal-deep py-20 text-white">
      <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
        <div className="text-center">
          <p className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-sand">
            Live Resort Configuration · {settings.currency}
          </p>
          <h2 className="mt-3 font-display text-[36px] sm:text-[42px] font-semibold uppercase tracking-[0.14em]">
            Rates, Sessions &amp; Policies
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-[14.5px] text-white/75">
            All published rates come directly from our active pricing engine. Final walk-in charges
            are verified by reception staff based on actual check-in time and confirmed headcount.
          </p>
        </div>

        {/* Banyan Dark-Surface Centered Tab Switcher */}
        <div className="mt-10 flex flex-wrap justify-center gap-2 border-b border-white/20">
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
              className={`px-6 py-3.5 font-display text-[13.5px] font-semibold uppercase tracking-[0.18em] border-b-2 transition cursor-pointer ${
                tab === item.id
                  ? 'border-sand text-sand'
                  : 'border-transparent text-white/70 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Season Selector for Rate Tabs */}
        {(tab === 'entrance' || tab === 'cottages') && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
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
                  className={`border px-4 py-2 font-display text-[12px] font-semibold uppercase tracking-[0.14em] transition cursor-pointer ${
                    season === s.id
                      ? 'border-sand bg-sand text-white'
                      : 'border-white/30 text-white/80 hover:border-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <p className="text-[12.5px] text-white/70">
              Deposit for Advance Reservations: <strong className="text-sand">{settings.deposit_percent}%</strong> · Temporary Hold: <strong className="text-sand">{settings.hold_expiry_minutes} mins</strong>
            </p>
          </div>
        )}

        {/* TAB 1: ENTRANCE RATES */}
        {tab === 'entrance' && (
          <div className="mt-6 overflow-x-auto border border-white/20 bg-white/5">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="border-b border-white/20 bg-black/20">
                  <th className="p-4 font-display text-[12px] uppercase tracking-[0.16em] text-sand">
                    Guest Category
                  </th>
                  {sessions.map((s) => (
                    <th key={s.id} className="p-4">
                      <span className="block font-display text-[12px] uppercase tracking-[0.16em] text-sand">
                        {s.name}
                      </span>
                      <span className="block text-[11px] font-normal text-white/65 mt-0.5">
                        {formatTime12h(s.start_time)} – {formatTime12h(s.end_time)} ({s.duration_hours}h)
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/15 text-[14px]">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-white/5">
                    <td className="p-4">
                      <span className="block font-medium text-white">{cat.name}</span>
                      <span className="block text-[12px] text-white/65">
                        {cat.age_rule}
                        {cat.requires_proof ? ' · Original ID verified at desk' : ''}
                      </span>
                    </td>
                    {sessions.map((s) => {
                      const amt = getAdmissionAmount(cat.id, s.id);
                      return (
                        <td key={s.id} className="p-4 font-medium text-white">
                          {amt === 0 ? 'Complimentary' : formatPHP(amt)}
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
          <div className="mt-6 overflow-x-auto border border-white/20 bg-white/5">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="border-b border-white/20 bg-black/20">
                  <th className="p-4 font-display text-[12px] uppercase tracking-[0.16em] text-sand">
                    Cottage Collection
                  </th>
                  {sessions.map((s) => (
                    <th key={s.id} className="p-4">
                      <span className="block font-display text-[12px] uppercase tracking-[0.16em] text-sand">
                        {s.name}
                      </span>
                      <span className="block text-[11px] font-normal text-white/65 mt-0.5">
                        {formatTime12h(s.start_time)} – {formatTime12h(s.end_time)}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/15 text-[14px]">
                {uniqueCottageCategories.map((catName) => {
                  const sample = cottages.find((c) => c.category === catName);
                  return (
                    <tr key={catName} className="hover:bg-white/5">
                      <td className="p-4">
                        <span className="block font-medium text-white">{catName}</span>
                        <span className="block text-[12px] text-white/65">
                          Up to {sample?.max_capacity ?? 6} guests · {sample?.zone}
                        </span>
                      </td>
                      {sessions.map((s) => (
                        <td key={s.id} className="p-4 font-medium text-white">
                          {getCategoryCottageRange(catName, s.id)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="border-t border-white/15 px-4 py-3 text-[12.5px] text-white/70 flex items-center gap-2">
              <Info className="h-4 w-4 text-sand shrink-0" />
              Cottage rental covers the pavilion/cabana space only; entrance admission is calculated transparently per guest category.
            </div>
          </div>
        )}

        {/* TAB 3: SAFETY & POLICIES */}
        {tab === 'policies' && (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="border border-white/20 bg-white/5 p-6">
              <h3 className="flex items-center gap-2 font-display text-[17px] font-semibold uppercase tracking-[0.14em] text-sand">
                <ShieldAlert className="h-4 w-4" />
                Natural-Water Pool Safety Rules
              </h3>
              <ul className="mt-4 space-y-2.5 text-[14px] text-white/85">
                {settings.safety_rules.map((rule, idx) => (
                  <li key={idx} className="flex gap-2.5">
                    <span className="text-sand font-display font-semibold">0{idx + 1}.</span>
                    <span>{rule}</span>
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
                <div key={p.title} className="border border-white/20 bg-white/5 p-5">
                  <h4 className="font-display text-[14px] font-semibold uppercase tracking-[0.16em] text-sand">
                    {p.title}
                  </h4>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/85">{p.body}</p>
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
                <div key={method} className="border border-white/20 bg-white/5 p-6">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="h-4 w-4 text-sand" />
                    <h3 className="font-display text-[16px] font-semibold uppercase tracking-[0.16em] text-sand">
                      {method.replaceAll('_', ' ')}
                    </h3>
                  </div>
                  {info.bank_name && (
                    <p className="mt-3 text-[13.5px] text-white">
                      <strong>Bank:</strong> {info.bank_name}
                    </p>
                  )}
                  {info.account_name && (
                    <p className="mt-1 text-[13.5px] text-white">
                      <strong>Account Name:</strong> {info.account_name}
                    </p>
                  )}
                  {info.account_number && (
                    <p className="mt-1 text-[13.5px] text-white">
                      <strong>Account / Mobile No.:</strong> {info.account_number}
                    </p>
                  )}
                  {info.note && (
                    <p className="mt-2.5 text-[13px] leading-relaxed text-white/75">{info.note}</p>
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
