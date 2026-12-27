import { createClient } from '@/lib/supabase/server';
import type {
  AdmissionRateRule,
  Announcement,
  Cottage,
  CottageRateRule,
  FAQ,
  GuestCategory,
  Profile,
  ResortSettings,
  SpecialDate,
  TimeSession,
} from '@/types/resort';

export interface PublicResortData {
  settings: ResortSettings;
  categories: GuestCategory[];
  sessions: TimeSession[];
  specialDates: SpecialDate[];
  admissionRules: AdmissionRateRule[];
  cottages: Cottage[];
  cottageRules: CottageRateRule[];
  announcements: Announcement[];
  faqs: FAQ[];
}

export async function getCurrentUserProfile(): Promise<{
  userId: string | null;
  email: string | null;
  profile: Profile | null;
}> {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) {
    return { userId: null, email: null, profile: null };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', claims.sub)
    .maybeSingle();

  return {
    userId: String(claims.sub),
    email: typeof claims.email === 'string' ? claims.email : profile?.email ?? null,
    profile: (profile as Profile | null) ?? null,
  };
}

export async function getUserUnreadNotificationCount(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  return count ?? 0;
}

export async function getPublicResortData(): Promise<PublicResortData> {
  const supabase = await createClient();

  const [
    settingsRes,
    categoriesRes,
    sessionsRes,
    specialDatesRes,
    admissionRulesRes,
    cottagesRes,
    cottageRulesRes,
    announcementsRes,
    faqsRes,
  ] = await Promise.all([
    supabase.from('resort_settings').select('*').eq('id', 1).single(),
    supabase.from('guest_categories').select('*').eq('is_active', true).order('sort_order'),
    supabase.from('time_sessions').select('*').eq('is_active', true).order('sort_order'),
    supabase.from('special_dates').select('*').order('date_value'),
    supabase.from('admission_rate_rules').select('*').eq('is_active', true),
    supabase.from('cottages').select('*').neq('status', 'inactive').order('sort_order'),
    supabase.from('cottage_rate_rules').select('*').eq('is_active', true),
    supabase
      .from('announcements')
      .select('*')
      .eq('is_active', true)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.from('faqs').select('*').eq('is_active', true).order('sort_order'),
  ]);

  return {
    settings: settingsRes.data as ResortSettings,
    categories: (categoriesRes.data ?? []) as GuestCategory[],
    sessions: (sessionsRes.data ?? []) as TimeSession[],
    specialDates: (specialDatesRes.data ?? []) as SpecialDate[],
    admissionRules: (admissionRulesRes.data ?? []) as AdmissionRateRule[],
    cottages: (cottagesRes.data ?? []) as Cottage[],
    cottageRules: (cottageRulesRes.data ?? []) as CottageRateRule[],
    announcements: (announcementsRes.data ?? []) as Announcement[],
    faqs: (faqsRes.data ?? []) as FAQ[],
  };
}

export async function writeAuditLog(params: {
  action: string;
  entityType: string;
  entityId: string | number;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  reason?: string;
}) {
  const supabase = await createClient();
  const { userId, email, profile } = await getCurrentUserProfile();
  if (!userId) return;

  await supabase.from('audit_logs').insert({
    actor_id: userId,
    actor_email: email ?? profile?.email ?? '',
    actor_role: profile?.role ?? 'staff',
    action: params.action,
    entity_type: params.entityType,
    entity_id: String(params.entityId),
    old_values: params.oldValues ?? null,
    new_values: params.newValues ?? null,
    reason: params.reason ?? '',
  });
}
