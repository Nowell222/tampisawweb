import type {
  AdmissionRateRule,
  Cottage,
  CottageRateRule,
  GuestCategory,
  SeasonType,
  SpecialDate,
  TimeSession,
} from '@/types/resort';

export interface AdmissionLineItem {
  categoryId: number;
  code: string;
  name: string;
  count: number;
  unitPrice: number;
  subtotal: number;
  requiresProof: boolean;
  countsTowardCapacity: boolean;
  ruleName: string;
}

export interface CottageLineItem {
  cottageId: number;
  code: string;
  name: string;
  category: string;
  sessionName: string;
  unitPrice: number;
  extraGuestFee: number;
  subtotal: number;
}

export interface PricingCalculation {
  visitDate: string;
  seasonType: SeasonType;
  seasonLabel: string;
  isClosedDate: boolean;
  session: TimeSession | null;
  admissionLines: AdmissionLineItem[];
  admissionSubtotal: number;
  cottageLine: CottageLineItem | null;
  cottageSubtotal: number;
  discountAmount: number;
  totalGuests: number;
  capacityHeadcount: number;
  totalAmount: number;
  depositPercent: number;
  depositRequired: number;
  balanceOnArrival: number;
}

export function formatPHP(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatTime12h(time24: string): string {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr ?? 0);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function getTodayManilaISO(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

export function formatManilaDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatManilaTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatGuestCount(count: number): string {
  const n = Number(count) || 0;
  return n === 1 ? '1 guest' : `${n} guests`;
}

export function formatGuestBreakdown(
  breakdown: Record<string, number> | null | undefined,
  categories: GuestCategory[]
): string {
  if (!breakdown) return '';
  const parts: string[] = [];
  for (const cat of categories) {
    const count = Math.max(0, Math.floor(Number(breakdown[cat.code] ?? 0)));
    if (count <= 0) continue;
    const shortName = cat.name.split(' ')[0];
    parts.push(`${count} ${shortName}${cat.requires_proof ? ' (ID)' : ''}`);
  }
  return parts.join(' · ');
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Cash',
  gcash: 'GCash',
  bank_transfer: 'Bank Transfer',
  card: 'Card',
  online_gateway: 'Online Gateway',
};

export function formatPaymentMethod(method: string): string {
  const key = (method || '').toLowerCase();
  return (
    PAYMENT_METHOD_LABELS[key] ??
    key.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

export function resolveSeasonForDate(
  visitDate: string,
  specialDates: SpecialDate[]
): { seasonType: SeasonType; seasonLabel: string; isClosedDate: boolean } {
  const match = specialDates.find((sd) => sd.date_value === visitDate);
  if (match) {
    if (match.season_type === 'closed') {
      return { seasonType: 'regular', seasonLabel: match.label, isClosedDate: true };
    }
    return {
      seasonType: match.season_type,
      seasonLabel: `${match.label} (${match.season_type.toUpperCase()})`,
      isClosedDate: false,
    };
  }

  const parsed = new Date(`${visitDate}T12:00:00+08:00`);
  const day = parsed.getDay();
  if (day === 0 || day === 6) {
    return { seasonType: 'weekend', seasonLabel: 'Weekend Rate', isClosedDate: false };
  }

  return { seasonType: 'regular', seasonLabel: 'Regular Weekday Rate', isClosedDate: false };
}

function isRuleEffectiveOn(rule: { effective_from: string; effective_to: string | null }, visitDate: string): boolean {
  if (rule.effective_from > visitDate) return false;
  if (rule.effective_to && rule.effective_to < visitDate) return false;
  return true;
}

export function findApplicableAdmissionRate(
  categoryId: number,
  sessionId: number,
  visitDate: string,
  seasonType: SeasonType,
  rules: AdmissionRateRule[]
): AdmissionRateRule | null {
  const eligible = rules.filter(
    (r) =>
      r.is_active &&
      r.category_id === categoryId &&
      r.session_id === sessionId &&
      isRuleEffectiveOn(r, visitDate)
  );

  const exactSeason = eligible
    .filter((r) => r.season_type === seasonType)
    .sort((a, b) => b.priority - a.priority || b.effective_from.localeCompare(a.effective_from));
  if (exactSeason[0]) return exactSeason[0];

  const fallback = eligible
    .filter((r) => r.season_type === 'regular')
    .sort((a, b) => b.priority - a.priority || b.effective_from.localeCompare(a.effective_from));
  return fallback[0] ?? eligible[0] ?? null;
}

export function findApplicableCottageRate(
  cottageId: number,
  sessionId: number,
  visitDate: string,
  seasonType: SeasonType,
  rules: CottageRateRule[]
): CottageRateRule | null {
  const eligible = rules.filter(
    (r) =>
      r.is_active &&
      r.cottage_id === cottageId &&
      r.session_id === sessionId &&
      isRuleEffectiveOn(r, visitDate)
  );

  const exactSeason = eligible
    .filter((r) => r.season_type === seasonType)
    .sort((a, b) => b.effective_from.localeCompare(a.effective_from));
  if (exactSeason[0]) return exactSeason[0];

  const fallback = eligible
    .filter((r) => r.season_type === 'regular')
    .sort((a, b) => b.effective_from.localeCompare(a.effective_from));
  return fallback[0] ?? eligible[0] ?? null;
}

export function calculateResortPricing(params: {
  visitDate: string;
  sessionId: number;
  guestBreakdown: Record<string, number>;
  cottageId: number | null;
  categories: GuestCategory[];
  sessions: TimeSession[];
  specialDates: SpecialDate[];
  admissionRules: AdmissionRateRule[];
  cottages: Cottage[];
  cottageRules: CottageRateRule[];
  depositPercent?: number;
  manualDiscount?: number;
}): PricingCalculation {
  const {
    visitDate,
    sessionId,
    guestBreakdown,
    cottageId,
    categories,
    sessions,
    specialDates,
    admissionRules,
    cottages,
    cottageRules,
    depositPercent = 50,
    manualDiscount = 0,
  } = params;

  const { seasonType, seasonLabel, isClosedDate } = resolveSeasonForDate(visitDate, specialDates);
  const session = sessions.find((s) => s.id === sessionId) ?? sessions[0] ?? null;

  const admissionLines: AdmissionLineItem[] = [];
  let admissionSubtotal = 0;
  let totalGuests = 0;
  let capacityHeadcount = 0;

  for (const cat of categories.filter((c) => c.is_active)) {
    const count = Math.max(0, Math.floor(Number(guestBreakdown[cat.code] ?? 0)));
    if (count <= 0) continue;
    totalGuests += count;
    if (cat.counts_toward_capacity) {
      capacityHeadcount += count;
    }

    const rule = session
      ? findApplicableAdmissionRate(cat.id, session.id, visitDate, seasonType, admissionRules)
      : null;
    const unitPrice = rule ? Number(rule.amount) : 0;
    const subtotal = unitPrice * count;
    admissionSubtotal += subtotal;

    admissionLines.push({
      categoryId: cat.id,
      code: cat.code,
      name: cat.name,
      count,
      unitPrice,
      subtotal,
      requiresProof: cat.requires_proof,
      countsTowardCapacity: cat.counts_toward_capacity,
      ruleName: rule?.name ?? `${cat.name} Standard`,
    });
  }

  let cottageLine: CottageLineItem | null = null;
  let cottageSubtotal = 0;
  if (cottageId && session) {
    const cottage = cottages.find((c) => c.id === cottageId);
    if (cottage) {
      const rule = findApplicableCottageRate(cottage.id, session.id, visitDate, seasonType, cottageRules);
      const unitPrice = rule ? Number(rule.amount) : 0;
      const extraGuests = Math.max(0, capacityHeadcount - cottage.max_capacity);
      const extraGuestFee = rule ? extraGuests * Number(rule.extra_guest_fee ?? 0) : 0;
      cottageSubtotal = unitPrice + extraGuestFee;
      cottageLine = {
        cottageId: cottage.id,
        code: cottage.code,
        name: cottage.name,
        category: cottage.category,
        sessionName: session.name,
        unitPrice,
        extraGuestFee,
        subtotal: cottageSubtotal,
      };
    }
  }

  const discountAmount = Math.max(0, Math.min(manualDiscount, admissionSubtotal + cottageSubtotal));
  const totalAmount = Math.max(0, admissionSubtotal + cottageSubtotal - discountAmount);
  const depositRequired = Math.round((totalAmount * depositPercent) / 100);
  const balanceOnArrival = Math.max(0, totalAmount - depositRequired);

  return {
    visitDate,
    seasonType,
    seasonLabel,
    isClosedDate,
    session,
    admissionLines,
    admissionSubtotal,
    cottageLine,
    cottageSubtotal,
    discountAmount,
    totalGuests,
    capacityHeadcount,
    totalAmount,
    depositPercent,
    depositRequired,
    balanceOnArrival,
  };
}
