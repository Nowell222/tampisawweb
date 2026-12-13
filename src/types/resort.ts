export type UserRole = 'guest' | 'staff' | 'admin';

export type SeasonType = 'regular' | 'weekend' | 'holiday' | 'peak' | 'promo';

export type WalkinStatus =
  | 'submitted'
  | 'waiting'
  | 'called'
  | 'verifying'
  | 'awaiting_payment'
  | 'paid'
  | 'admitted'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'no_show'
  | 'rejected';

export type ReservationStatus =
  | 'draft'
  | 'pending_submission'
  | 'pending_approval'
  | 'pending_payment'
  | 'payment_verification'
  | 'confirmed'
  | 'checked_in'
  | 'completed'
  | 'change_requested'
  | 'cancellation_requested'
  | 'cancelled'
  | 'expired'
  | 'no_show'
  | 'refund_pending'
  | 'refunded'
  | 'rejected';

export type PaymentStatus =
  | 'unpaid'
  | 'pending'
  | 'for_verification'
  | 'partially_paid'
  | 'paid'
  | 'failed'
  | 'refund_pending'
  | 'refunded'
  | 'voided';

export type PaymentMethod = 'cash' | 'gcash' | 'bank_transfer' | 'card' | 'online_gateway';

export type CottageStatus = 'available' | 'cleaning' | 'maintenance' | 'inactive';

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  emergency_contact: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ResortSettings {
  id: number;
  resort_name: string;
  tagline: string;
  description: string;
  address: string;
  map_url: string;
  phone: string;
  email: string;
  operating_hours_label: string;
  open_time: string;
  close_time: string;
  timezone: string;
  currency: string;
  max_daily_capacity: number;
  max_pool_capacity: number;
  reservation_lead_days: number;
  reservation_horizon_days: number;
  hold_expiry_minutes: number;
  turnover_buffer_minutes: number;
  deposit_percent: number;
  walkin_ref_prefix: string;
  reservation_ref_prefix: string;
  walkin_expiry_hours: number;
  operating_status: 'open' | 'restricted' | 'closed';
  water_condition_note: string;
  natural_water_overview: string;
  safety_rules: string[];
  policy_cancellation: string;
  policy_rescheduling: string;
  policy_noshow: string;
  policy_outside_food: string;
  policy_discounts: string;
  enabled_payment_methods: string[];
  payment_instructions: Record<
    string,
    {
      bank_name?: string;
      account_name?: string;
      account_number?: string;
      note?: string;
    }
  >;
  updated_at: string;
}

export interface GuestCategory {
  id: number;
  code: string;
  name: string;
  description: string;
  age_rule: string;
  discount_percent: number;
  requires_proof: boolean;
  counts_toward_capacity: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface TimeSession {
  id: number;
  code: string;
  name: string;
  description: string;
  start_time: string;
  end_time: string;
  duration_hours: number;
  grace_minutes: number;
  overtime_hourly_rate: number;
  is_active: boolean;
  sort_order: number;
}

export interface SpecialDate {
  id: number;
  date_value: string;
  label: string;
  season_type: 'holiday' | 'peak' | 'promo' | 'closed';
  notes: string;
}

export interface AdmissionRateRule {
  id: number;
  name: string;
  category_id: number;
  session_id: number;
  season_type: SeasonType;
  amount: number;
  priority: number;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  notes: string;
}

export interface Cottage {
  id: number;
  code: string;
  name: string;
  slug: string;
  category: string;
  tagline: string;
  description: string;
  zone: string;
  max_capacity: number;
  strict_capacity: boolean;
  seating_config: string;
  size_sqm: number;
  view_label: string;
  amenities: string[];
  images: string[];
  pricing_basis: 'per_session' | 'per_day' | 'per_hour';
  status: CottageStatus;
  reservation_eligible: boolean;
  walkin_eligible: boolean;
  is_featured: boolean;
  restrictions: string;
  sort_order: number;
}

export interface CottageRateRule {
  id: number;
  cottage_id: number;
  session_id: number;
  season_type: SeasonType;
  amount: number;
  extra_guest_fee: number;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  notes: string;
}

export interface Addon {
  id: number;
  code: string;
  name: string;
  category: 'spa_wellness' | 'dining' | 'equipment' | 'experience';
  description: string;
  inclusions: string[];
  pricing_mode: 'per_person' | 'per_stay' | 'per_session';
  price: number;
  image_url: string;
  requires_service_slot: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface SelectedAddonItem {
  addonId: number;
  code: string;
  name: string;
  category: Addon['category'];
  pricingMode: Addon['pricing_mode'];
  quantity: number;
  serviceSlot?: string;
  unitPrice: number;
  subtotal: number;
}

export interface CottageAvailabilityRow {
  cottage_id: number;
  is_available: boolean;
  unavailable_reason: string;
}

export interface WalkinSubmission {
  id: number;
  reference_no: string;
  qr_token: string;
  queue_number: number;
  user_id: string | null;
  representative_name: string;
  phone: string;
  email: string | null;
  visit_date: string;
  arrival_window: string;
  session_id: number;
  guest_breakdown: Record<string, number>;
  total_guests: number;
  preferred_cottage_id: number | null;
  selected_addons: SelectedAddonItem[];
  special_notes: string;
  policy_acknowledged: boolean;
  estimated_breakdown: Record<string, unknown>;
  estimated_total: number;
  original_submission: Record<string, unknown>;
  correction_notes: string;
  status: WalkinStatus;
  rejection_reason: string;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Reservation {
  id: number;
  booking_ref: string;
  qr_token: string;
  user_id: string | null;
  guest_name: string;
  guest_email: string | null;
  guest_phone: string;
  visit_date: string;
  session_id: number;
  start_at: string;
  end_at: string;
  cottage_id: number;
  guest_breakdown: Record<string, number>;
  total_guests: number;
  selected_addons: SelectedAddonItem[];
  rate_snapshot: Record<string, unknown>;
  admission_subtotal: number;
  cottage_subtotal: number;
  addons_subtotal: number;
  discount_amount: number;
  total_amount: number;
  deposit_required: number;
  amount_paid: number;
  balance_due: number;
  status: ReservationStatus;
  payment_status: PaymentStatus;
  hold_expires_at: string | null;
  special_requests: string;
  change_request_note: string;
  cancellation_reason: string;
  created_at: string;
  updated_at: string;
}

export interface Visit {
  id: number;
  visit_ref: string;
  walkin_submission_id: number | null;
  reservation_id: number | null;
  user_id: string | null;
  guest_name: string;
  phone: string | null;
  visit_date: string;
  session_id: number;
  cottage_id: number | null;
  guest_breakdown: Record<string, number>;
  total_guests: number;
  actual_checkin_at: string;
  actual_checkout_at: string | null;
  rate_snapshot: Record<string, unknown>;
  admission_subtotal: number;
  cottage_subtotal: number;
  addons_subtotal: number;
  overtime_fee: number;
  discount_amount: number;
  final_total: number;
  amount_paid: number;
  balance_due: number;
  payment_status: PaymentStatus;
  status: 'admitted' | 'checked_out' | 'completed';
  notes: string;
  created_at: string;
}

export interface Payment {
  id: number;
  transaction_no: string;
  reservation_id: number | null;
  visit_id: number | null;
  walkin_submission_id: number | null;
  user_id: string | null;
  amount: number;
  method: PaymentMethod;
  provider_reference: string;
  proof_url: string;
  status: PaymentStatus;
  verified_by: string | null;
  verified_at: string | null;
  rejection_reason: string;
  recorded_by: string | null;
  shift_id: number | null;
  notes: string;
  created_at: string;
}

export interface Receipt {
  id: number;
  receipt_no: string;
  payment_id: number;
  reservation_id: number | null;
  visit_id: number | null;
  issued_by: string | null;
  snapshot: Record<string, unknown>;
  issued_at: string;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  severity: 'info' | 'advisory' | 'closure';
  is_pinned: boolean;
  publish_from: string;
  publish_to: string | null;
  is_active: boolean;
  created_at: string;
}

export interface FAQ {
  id: number;
  question: string;
  answer: string;
  category: string;
  sort_order: number;
  is_active: boolean;
}

export interface NotificationItem {
  id: number;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'alert';
  related_ref: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: number;
  actor_id: string | null;
  actor_email: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  reason: string;
  created_at: string;
}

export interface CashierShift {
  id: number;
  staff_id: string;
  opened_at: string;
  closed_at: string | null;
  opening_cash: number;
  actual_closing_cash: number | null;
  discrepancy: number | null;
  status: 'open' | 'closed';
  notes: string;
}
