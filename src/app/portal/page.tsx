import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { CustomerAppShell } from '@/components/CustomerAppShell';
import { GuestPortalClient, type PortalTab } from '@/components/GuestPortalClient';
import type {
  NotificationItem,
  Payment,
  Receipt,
  Reservation,
  Visit,
  WalkinSubmission,
} from '@/types/resort';

export const dynamic = 'force-dynamic';

const VALID_TABS: PortalTab[] = [
  'overview',
  'reservations',
  'visits',
  'payments',
  'notifications',
  'rates',
  'profile',
];

const TAB_TITLES: Record<PortalTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Dashboard',
    subtitle: 'Your stays, quick actions, and live spring conditions',
  },
  reservations: {
    title: 'My Bookings',
    subtitle: 'Manage reservations, deposit proofs, and check-in QR passes',
  },
  visits: {
    title: 'Visit History',
    subtitle: 'Past spring visits and one-tap rebooking',
  },
  payments: {
    title: 'Payments & Receipts',
    subtitle: 'Payment statuses and printable system acknowledgements',
  },
  notifications: {
    title: 'Notifications',
    subtitle: 'Booking confirmations, reminders, and desk alerts',
  },
  rates: {
    title: 'Rates & Safety',
    subtitle: 'Live resort pricing, policies, payment instructions, and contact info',
  },
  profile: {
    title: 'My Profile',
    subtitle: 'Keep your contact details updated for faster reservations',
  },
};

export default async function GuestPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ tab: rawTab }, { userId, profile }, data] = await Promise.all([
    searchParams,
    getCurrentUserProfile(),
    getPublicResortData(),
  ]);

  if (!userId || !profile) {
    redirect('/login?next=/portal');
  }

  const activeTab: PortalTab = VALID_TABS.includes(rawTab as PortalTab)
    ? (rawTab as PortalTab)
    : 'overview';

  const supabase = await createClient();
  const [resQ, walkinQ, visitsQ, paymentsQ, receiptsQ, notifQ] = await Promise.all([
    supabase.from('reservations').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('walkin_submissions').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('visits').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('payments').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('receipts').select('*').order('issued_at', { ascending: false }),
    supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
  ]);

  const notifications = (notifQ.data ?? []) as NotificationItem[];
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const headerMeta = TAB_TITLES[activeTab];

  return (
    <CustomerAppShell
      settings={data.settings}
      profile={profile}
      title={headerMeta.title}
      subtitle={headerMeta.subtitle}
      unreadCount={unreadCount}
      activeNav={activeTab}
    >
      <GuestPortalClient
        settings={data.settings}
        profile={profile}
        reservations={(resQ.data ?? []) as Reservation[]}
        walkins={(walkinQ.data ?? []) as WalkinSubmission[]}
        visits={(visitsQ.data ?? []) as Visit[]}
        payments={(paymentsQ.data ?? []) as Payment[]}
        receipts={(receiptsQ.data ?? []) as Receipt[]}
        notifications={notifications}
        cottages={data.cottages}
        sessions={data.sessions}
        categories={data.categories}
        admissionRules={data.admissionRules}
        cottageRules={data.cottageRules}
        initialTab={activeTab}
      />
    </CustomerAppShell>
  );
}
