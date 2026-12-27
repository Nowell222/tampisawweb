import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  Hourglass,
  KeyRound,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';

interface BadgeConfig {
  label: string;
  classes: string;
  icon: ReactNode;
}

const STATUS_MAP: Record<string, BadgeConfig> = {
  // Cottage statuses
  available: {
    label: 'Available',
    classes: 'bg-[#E6F3F0] text-[#14594C] border-[#B8DDD5]',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />,
  },
  held: {
    label: 'Held',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <Hourglass className="h-3.5 w-3.5 shrink-0" />,
  },
  reserved: {
    label: 'Reserved',
    classes: 'bg-[#E8F0F6] text-[#1F4A66] border-[#BDD3E3]',
    icon: <KeyRound className="h-3.5 w-3.5 shrink-0" />,
  },
  occupied: {
    label: 'Occupied',
    classes: 'bg-[#16302B] text-white border-[#16302B]',
    icon: <LogIn className="h-3.5 w-3.5 shrink-0" />,
  },
  cleaning: {
    label: 'Cleaning',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <Sparkles className="h-3.5 w-3.5 shrink-0" />,
  },
  maintenance: {
    label: 'Maintenance',
    classes: 'bg-[#FBEAEA] text-[#8B2C2C] border-[#E8BEBE]',
    icon: <Wrench className="h-3.5 w-3.5 shrink-0" />,
  },
  inactive: {
    label: 'Inactive',
    classes: 'bg-[#EAF1EE] text-[#4E635E] border-[#D7E0DC]',
    icon: <Ban className="h-3.5 w-3.5 shrink-0" />,
  },

  // Queue / Walk-in & Reservation statuses
  submitted: {
    label: 'Submitted',
    classes: 'bg-[#E8F0F6] text-[#1F4A66] border-[#BDD3E3]',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" />,
  },
  waiting: {
    label: 'In Queue',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" />,
  },
  called: {
    label: 'Called to Desk',
    classes: 'bg-[#16302B] text-white border-[#16302B]',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" />,
  },
  verifying: {
    label: 'Verifying',
    classes: 'bg-[#E8F0F6] text-[#1F4A66] border-[#BDD3E3]',
    icon: <Eye className="h-3.5 w-3.5 shrink-0" />,
  },
  awaiting_payment: {
    label: 'Awaiting Payment',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <Hourglass className="h-3.5 w-3.5 shrink-0" />,
  },
  pending_payment: {
    label: 'Pending Payment',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <Hourglass className="h-3.5 w-3.5 shrink-0" />,
  },
  pending_approval: {
    label: 'Pending Approval',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" />,
  },
  payment_verification: {
    label: 'For Payment Verification',
    classes: 'bg-[#E8F0F6] text-[#1F4A66] border-[#BDD3E3]',
    icon: <Eye className="h-3.5 w-3.5 shrink-0" />,
  },
  for_verification: {
    label: 'For Verification',
    classes: 'bg-[#E8F0F6] text-[#1F4A66] border-[#BDD3E3]',
    icon: <Eye className="h-3.5 w-3.5 shrink-0" />,
  },
  confirmed: {
    label: 'Confirmed',
    classes: 'bg-[#E6F3F0] text-[#14594C] border-[#B8DDD5]',
    icon: <ShieldCheck className="h-3.5 w-3.5 shrink-0" />,
  },
  admitted: {
    label: 'Admitted',
    classes: 'bg-[#16302B] text-white border-[#16302B]',
    icon: <LogIn className="h-3.5 w-3.5 shrink-0" />,
  },
  checked_in: {
    label: 'Checked In',
    classes: 'bg-[#16302B] text-white border-[#16302B]',
    icon: <LogIn className="h-3.5 w-3.5 shrink-0" />,
  },
  checked_out: {
    label: 'Checked Out',
    classes: 'bg-[#EAF1EE] text-[#3E524E] border-[#D7E0DC]',
    icon: <LogOut className="h-3.5 w-3.5 shrink-0" />,
  },
  completed: {
    label: 'Completed',
    classes: 'bg-[#E6F3F0] text-[#14594C] border-[#B8DDD5]',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />,
  },
  change_requested: {
    label: 'Change Requested',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" />,
  },
  cancellation_requested: {
    label: 'Cancel Requested',
    classes: 'bg-[#FBEAEA] text-[#8B2C2C] border-[#E8BEBE]',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" />,
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'bg-[#FBEAEA] text-[#8B2C2C] border-[#E8BEBE]',
    icon: <XCircle className="h-3.5 w-3.5 shrink-0" />,
  },
  expired: {
    label: 'Expired',
    classes: 'bg-[#EAF1EE] text-[#4E635E] border-[#D7E0DC]',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" />,
  },
  no_show: {
    label: 'No-Show',
    classes: 'bg-[#FBEAEA] text-[#8B2C2C] border-[#E8BEBE]',
    icon: <Ban className="h-3.5 w-3.5 shrink-0" />,
  },
  rejected: {
    label: 'Rejected',
    classes: 'bg-[#FBEAEA] text-[#8B2C2C] border-[#E8BEBE]',
    icon: <XCircle className="h-3.5 w-3.5 shrink-0" />,
  },

  // Payment statuses
  unpaid: {
    label: 'Unpaid',
    classes: 'bg-[#FBEAEA] text-[#8B2C2C] border-[#E8BEBE]',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" />,
  },
  pending: {
    label: 'Pending',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" />,
  },
  partially_paid: {
    label: 'Partially Paid',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <Hourglass className="h-3.5 w-3.5 shrink-0" />,
  },
  paid: {
    label: 'Paid',
    classes: 'bg-[#E6F3F0] text-[#14594C] border-[#B8DDD5]',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />,
  },
  refund_pending: {
    label: 'Refund Pending',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <Hourglass className="h-3.5 w-3.5 shrink-0" />,
  },
  refunded: {
    label: 'Refunded',
    classes: 'bg-[#EAF1EE] text-[#3E524E] border-[#D7E0DC]',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />,
  },
  voided: {
    label: 'Voided',
    classes: 'bg-[#EAF1EE] text-[#4E635E] border-[#D7E0DC]',
    icon: <Ban className="h-3.5 w-3.5 shrink-0" />,
  },
  open: {
    label: 'Spring Open',
    classes: 'bg-[#E6F3F0] text-[#14594C] border-[#B8DDD5]',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />,
  },
  restricted: {
    label: 'Restricted Use',
    classes: 'bg-[#FBF3E4] text-[#7D5211] border-[#E7CFA1]',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" />,
  },
  closed: {
    label: 'Temporarily Closed',
    classes: 'bg-[#FBEAEA] text-[#8B2C2C] border-[#E8BEBE]',
    icon: <Ban className="h-3.5 w-3.5 shrink-0" />,
  },
};

export function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const key = status.toLowerCase();
  const cfg = STATUS_MAP[key] ?? {
    label: status.replaceAll('_', ' '),
    classes: 'bg-[#EAF1EE] text-[#16302B] border-[#D7E0DC]',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-[0.04em] ${cfg.classes} ${className}`}
    >
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
}
