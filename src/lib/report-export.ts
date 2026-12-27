import type {
  Cottage,
  Payment,
  Profile,
  Reservation,
  ResortSettings,
  TimeSession,
  Visit,
} from '@/types/resort';

export type ReportScope = 'all' | 'today';

export interface ReportPaymentMethodRow {
  code: string;
  label: string;
  count: number;
  amount: number;
  sharePct: number;
}

export interface ReportCottageRow {
  id: number;
  code: string;
  name: string;
  category: string;
  zone: string;
  maxCapacity: number;
  status: string;
  reservationEligible: boolean;
  walkinEligible: boolean;
  reservationsCount: number;
  visitsCount: number;
  revenue: number;
  sharePct: number;
}

export interface ReportReservationRow {
  bookingRef: string;
  visitDate: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  cottageLabel: string;
  sessionName: string;
  totalGuests: number;
  admissionSubtotal: number;
  cottageSubtotal: number;
  discountAmount: number;
  totalAmount: number;
  depositRequired: number;
  amountPaid: number;
  balanceDue: number;
  status: string;
  paymentStatus: string;
}

export interface ReportVisitRow {
  visitRef: string;
  visitDate: string;
  guestName: string;
  cottageLabel: string;
  sessionName: string;
  totalGuests: number;
  admissionSubtotal: number;
  cottageSubtotal: number;
  overtimeFee: number;
  discountAmount: number;
  finalTotal: number;
  status: string;
}

export interface ReportPaymentRow {
  transactionNo: string;
  createdAt: string;
  methodCode: string;
  methodLabel: string;
  providerReference: string;
  status: string;
  amount: number;
  notes: string;
}

export interface OperationsReportData {
  reportId: string;
  scope: ReportScope;
  scopeLabel: string;
  today: string;
  generatedAtISO: string;
  generatedAtLabel: string;
  preparedByName: string;
  preparedByEmail: string;
  currency: string;
  kpis: {
    totalRevenue: number;
    paidTxCount: number;
    admissionRev: number;
    cottageRev: number;
    overtimeRev: number;
    discountTotal: number;
    netVisitRev: number;
    totalGuestsServed: number;
    visitsCount: number;
    reservationsCount: number;
    activeReservationsCount: number;
    totalReservationAmount: number;
    totalReservationPaid: number;
    totalReservationBalance: number;
  };
  paymentMethods: ReportPaymentMethodRow[];
  cottageRows: ReportCottageRow[];
  cottageTotals: {
    totalReservations: number;
    totalVisits: number;
    totalRevenue: number;
  };
  reservationRows: ReportReservationRow[];
  visitRows: ReportVisitRow[];
  paymentRows: ReportPaymentRow[];
}

const METHOD_LABELS: Record<string, string> = {
  cash: 'Cash',
  gcash: 'GCash',
  bank_transfer: 'Bank Transfer',
  card: 'Card',
  online_gateway: 'Online Gateway',
};

function formatMethodLabel(code: string): string {
  return METHOD_LABELS[code] ?? code.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatStatusLabel(status: string): string {
  return status.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDateTimeManila(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function buildOperationsReport({
  settings,
  adminProfile,
  scope,
  today,
  cottages,
  sessions,
  reservations,
  visits,
  payments,
  generatedAtISO,
}: {
  settings: ResortSettings;
  adminProfile: Profile;
  scope: ReportScope;
  today: string;
  cottages: Cottage[];
  sessions: TimeSession[];
  reservations: Reservation[];
  visits: Visit[];
  payments: Payment[];
  generatedAtISO?: string;
}): OperationsReportData {
  const nowISO = generatedAtISO ?? new Date().toISOString();
  const dateCompact = today.replaceAll('-', '');
  const reportId = `RPT-${dateCompact}-${scope === 'today' ? 'DAILY' : 'ALL'}`;
  const scopeLabel =
    scope === 'today' ? `Daily Operations (${today})` : 'All Recorded Data';

  const cottageById = new Map(cottages.map((c) => [c.id, c]));
  const sessionById = new Map(sessions.map((s) => [s.id, s]));

  const scopedVisits =
    scope === 'today' ? visits.filter((v) => v.visit_date === today) : visits;
  const scopedReservations =
    scope === 'today' ? reservations.filter((r) => r.visit_date === today) : reservations;
  const scopedPaidPayments = payments.filter((p) => {
    if (p.status !== 'paid') return false;
    if (scope === 'today') return p.created_at.slice(0, 10) === today;
    return true;
  });

  const totalRevenue = scopedPaidPayments.reduce((s, p) => s + Number(p.amount), 0);
  const admissionRev = scopedVisits.reduce((s, v) => s + Number(v.admission_subtotal), 0);
  const cottageRev = scopedVisits.reduce((s, v) => s + Number(v.cottage_subtotal), 0);
  const overtimeRev = scopedVisits.reduce((s, v) => s + Number(v.overtime_fee), 0);
  const discountTotal = scopedVisits.reduce((s, v) => s + Number(v.discount_amount), 0);
  const netVisitRev = scopedVisits.reduce((s, v) => s + Number(v.final_total), 0);
  const totalGuestsServed = scopedVisits.reduce((s, v) => s + Number(v.total_guests), 0);
  const activeReservationsCount = scopedReservations.filter((r) =>
    ['pending_payment', 'payment_verification', 'confirmed', 'checked_in'].includes(r.status)
  ).length;
  const totalReservationAmount = scopedReservations.reduce(
    (s, r) => s + Number(r.total_amount),
    0
  );
  const totalReservationPaid = scopedReservations.reduce(
    (s, r) => s + Number(r.amount_paid),
    0
  );
  const totalReservationBalance = scopedReservations.reduce(
    (s, r) => s + Number(r.balance_due),
    0
  );

  // Payment method summary
  const methodBucket = new Map<string, { count: number; amount: number }>([
    ['cash', { count: 0, amount: 0 }],
    ['gcash', { count: 0, amount: 0 }],
    ['bank_transfer', { count: 0, amount: 0 }],
    ['card', { count: 0, amount: 0 }],
  ]);

  for (const p of scopedPaidPayments) {
    const existing = methodBucket.get(p.method) ?? { count: 0, amount: 0 };
    existing.count += 1;
    existing.amount += Number(p.amount);
    methodBucket.set(p.method, existing);
  }

  const paymentMethods: ReportPaymentMethodRow[] = Array.from(methodBucket.entries()).map(
    ([code, stats]) => ({
      code,
      label: formatMethodLabel(code),
      count: stats.count,
      amount: stats.amount,
      sharePct: totalRevenue > 0 ? stats.amount / totalRevenue : 0,
    })
  );

  // Cottage utilization summary (count only confirmed/checked-in/completed bookings)
  const rawCottageRows = cottages.map((c) => {
    const cVisits = scopedVisits.filter((v) => v.cottage_id === c.id);
    const cRes = scopedReservations.filter(
      (r) =>
        r.cottage_id === c.id &&
        ['confirmed', 'checked_in', 'completed'].includes(r.status)
    );
    const rev = cVisits.reduce((s, v) => s + Number(v.cottage_subtotal), 0);
    return {
      id: c.id,
      code: c.code,
      name: c.name,
      category: c.category,
      zone: c.zone,
      maxCapacity: c.max_capacity,
      status: formatStatusLabel(c.status),
      reservationEligible: c.reservation_eligible,
      walkinEligible: c.walkin_eligible,
      reservationsCount: cRes.length,
      visitsCount: cVisits.length,
      revenue: rev,
    };
  });

  const totalCottageReservations = rawCottageRows.reduce((s, r) => s + r.reservationsCount, 0);
  const totalCottageVisits = rawCottageRows.reduce((s, r) => s + r.visitsCount, 0);
  const totalCottageRevenue = rawCottageRows.reduce((s, r) => s + r.revenue, 0);

  const cottageRows: ReportCottageRow[] = rawCottageRows.map((row) => ({
    ...row,
    sharePct: totalCottageRevenue > 0 ? row.revenue / totalCottageRevenue : 0,
  }));

  // Detailed ledgers
  const reservationRows: ReportReservationRow[] = scopedReservations.map((r) => {
    const cot = cottageById.get(r.cottage_id);
    const sess = sessionById.get(r.session_id);
    return {
      bookingRef: r.booking_ref,
      visitDate: r.visit_date,
      guestName: r.guest_name,
      guestPhone: r.guest_phone,
      guestEmail: r.guest_email ?? '',
      cottageLabel: cot ? `${cot.name} (${cot.code})` : `Cottage #${r.cottage_id}`,
      sessionName: sess?.name ?? `Session #${r.session_id}`,
      totalGuests: Number(r.total_guests),
      admissionSubtotal: Number(r.admission_subtotal),
      cottageSubtotal: Number(r.cottage_subtotal),
      discountAmount: Number(r.discount_amount),
      totalAmount: Number(r.total_amount),
      depositRequired: Number(r.deposit_required),
      amountPaid: Number(r.amount_paid),
      balanceDue: Number(r.balance_due),
      status: formatStatusLabel(r.status),
      paymentStatus: formatStatusLabel(r.payment_status),
    };
  });

  const visitRows: ReportVisitRow[] = scopedVisits.map((v) => {
    const cot = v.cottage_id ? cottageById.get(v.cottage_id) : undefined;
    const sess = sessionById.get(v.session_id);
    return {
      visitRef: v.visit_ref,
      visitDate: v.visit_date,
      guestName: v.guest_name,
      cottageLabel: cot ? `${cot.name} (${cot.code})` : 'General Admission',
      sessionName: sess?.name ?? `Session #${v.session_id}`,
      totalGuests: Number(v.total_guests),
      admissionSubtotal: Number(v.admission_subtotal),
      cottageSubtotal: Number(v.cottage_subtotal),
      overtimeFee: Number(v.overtime_fee),
      discountAmount: Number(v.discount_amount),
      finalTotal: Number(v.final_total),
      status: formatStatusLabel(v.status),
    };
  });

  const paymentRows: ReportPaymentRow[] = scopedPaidPayments.map((p) => ({
    transactionNo: p.transaction_no,
    createdAt: formatDateTimeManila(p.created_at),
    methodCode: p.method,
    methodLabel: formatMethodLabel(p.method),
    providerReference: p.provider_reference || '—',
    status: formatStatusLabel(p.status),
    amount: Number(p.amount),
    notes: p.notes || '',
  }));

  return {
    reportId,
    scope,
    scopeLabel,
    today,
    generatedAtISO: nowISO,
    generatedAtLabel: formatDateTimeManila(nowISO),
    preparedByName: adminProfile.full_name || 'Resort Manager',
    preparedByEmail: adminProfile.email ?? '',
    currency: settings.currency || 'PHP',
    kpis: {
      totalRevenue,
      paidTxCount: scopedPaidPayments.length,
      admissionRev,
      cottageRev,
      overtimeRev,
      discountTotal,
      netVisitRev,
      totalGuestsServed,
      visitsCount: scopedVisits.length,
      reservationsCount: scopedReservations.length,
      activeReservationsCount,
      totalReservationAmount,
      totalReservationPaid,
      totalReservationBalance,
    },
    paymentMethods,
    cottageRows,
    cottageTotals: {
      totalReservations: totalCottageReservations,
      totalVisits: totalCottageVisits,
      totalRevenue: totalCottageRevenue,
    },
    reservationRows,
    visitRows,
    paymentRows,
  };
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function csvRow(cells: Array<string | number | boolean | null | undefined>): string {
  return cells.map(escapeCsvCell).join(',');
}

function fmt2(n: number): string {
  return Number(n || 0).toFixed(2);
}

function fmtPct(ratio: number): string {
  return `${(Number(ratio || 0) * 100).toFixed(1)}%`;
}

export function buildCorporateCSV(
  settings: ResortSettings,
  report: OperationsReportData
): string {
  const lines: string[] = [];

  // Section 0: Corporate Header Metadata
  lines.push(csvRow([settings.resort_name.toUpperCase()]));
  lines.push(csvRow(['OPERATIONS & REVENUE SUMMARY REPORT']));
  lines.push(csvRow([]));
  lines.push(csvRow(['Report ID', report.reportId]));
  lines.push(csvRow(['Reporting Scope', report.scopeLabel]));
  lines.push(csvRow(['Generated At', report.generatedAtLabel]));
  lines.push(
    csvRow([
      'Prepared By',
      report.preparedByEmail
        ? `${report.preparedByName} (${report.preparedByEmail})`
        : report.preparedByName,
    ])
  );
  lines.push(csvRow(['Currency', report.currency]));
  lines.push(csvRow(['Document Notice', 'Internal Management Report (Non-BIR Reference)']));
  lines.push(csvRow([]));

  // Section 1: Executive Financial & Operational Summary
  lines.push(csvRow(['SECTION 1: EXECUTIVE SUMMARY']));
  lines.push(csvRow(['Metric', 'Value', 'Notes']));
  lines.push(csvRow(['Verified Collections (PHP)', fmt2(report.kpis.totalRevenue), `${report.kpis.paidTxCount} paid transaction(s)`]));
  lines.push(csvRow(['Admission Revenue (PHP)', fmt2(report.kpis.admissionRev), 'From admitted visits']));
  lines.push(csvRow(['Cottage Revenue (PHP)', fmt2(report.kpis.cottageRev), 'From admitted visits']));
  lines.push(csvRow(['Overtime Fees (PHP)', fmt2(report.kpis.overtimeRev), 'Checkout adjustments']));
  lines.push(csvRow(['Discounts Applied (PHP)', fmt2(report.kpis.discountTotal), 'Verified deductions']));
  lines.push(csvRow(['Net Visit Revenue (PHP)', fmt2(report.kpis.netVisitRev), `${report.kpis.visitsCount} admitted visit(s)`]));
  lines.push(csvRow(['Guests Admitted', report.kpis.totalGuestsServed, 'Total headcount served']));
  lines.push(csvRow(['Reservations in Scope', report.kpis.reservationsCount, `${report.kpis.activeReservationsCount} active`]));
  lines.push(csvRow(['Reservations Total Value (PHP)', fmt2(report.kpis.totalReservationAmount), 'Gross booked value']));
  lines.push(csvRow(['Reservations Paid (PHP)', fmt2(report.kpis.totalReservationPaid), 'Collected deposits / payments']));
  lines.push(csvRow(['Reservations Balance Due (PHP)', fmt2(report.kpis.totalReservationBalance), 'Outstanding receivables']));
  lines.push(csvRow([]));

  // Section 2: Collections by Payment Method
  lines.push(csvRow(['SECTION 2: COLLECTIONS BY PAYMENT METHOD']));
  lines.push(csvRow(['Payment Method', 'Transactions', 'Amount (PHP)', 'Share (%)']));
  for (const m of report.paymentMethods) {
    lines.push(csvRow([m.label, m.count, fmt2(m.amount), fmtPct(m.sharePct)]));
  }
  lines.push(
    csvRow([
      'TOTAL',
      report.kpis.paidTxCount,
      fmt2(report.kpis.totalRevenue),
      report.kpis.totalRevenue > 0 ? '100.0%' : '0.0%',
    ])
  );
  lines.push(csvRow([]));

  // Section 3: Cottage Utilization & Revenue
  lines.push(csvRow(['SECTION 3: COTTAGE UTILIZATION & REVENUE']));
  lines.push(
    csvRow([
      'Code',
      'Cottage Name',
      'Category',
      'Zone',
      'Max Capacity',
      'Status',
      'Advance Booking',
      'Walk-In Eligible',
      'Reservations',
      'Admitted Uses',
      'Cottage Revenue (PHP)',
      'Revenue Share (%)',
    ])
  );
  for (const row of report.cottageRows) {
    lines.push(
      csvRow([
        row.code,
        row.name,
        row.category,
        row.zone,
        row.maxCapacity,
        row.status,
        row.reservationEligible ? 'Enabled' : 'Disabled',
        row.walkinEligible ? 'Enabled' : 'Disabled',
        row.reservationsCount,
        row.visitsCount,
        fmt2(row.revenue),
        fmtPct(row.sharePct),
      ])
    );
  }
  lines.push(
    csvRow([
      'TOTAL',
      `${report.cottageRows.length} Cottages`,
      '',
      '',
      '',
      '',
      '',
      '',
      report.cottageTotals.totalReservations,
      report.cottageTotals.totalVisits,
      fmt2(report.cottageTotals.totalRevenue),
      report.cottageTotals.totalRevenue > 0 ? '100.0%' : '0.0%',
    ])
  );
  lines.push(csvRow([]));

  // Section 4: Reservations Ledger
  lines.push(csvRow(['SECTION 4: RESERVATIONS LEDGER']));
  lines.push(
    csvRow([
      'Booking Ref',
      'Visit Date',
      'Guest Name',
      'Phone',
      'Email',
      'Cottage',
      'Session',
      'Guests',
      'Admission (PHP)',
      'Cottage (PHP)',
      'Discount (PHP)',
      'Total Amount (PHP)',
      'Deposit Req (PHP)',
      'Amount Paid (PHP)',
      'Balance Due (PHP)',
      'Status',
      'Payment Status',
    ])
  );
  if (report.reservationRows.length === 0) {
    lines.push(csvRow(['No reservations recorded for this reporting period.']));
  } else {
    for (const r of report.reservationRows) {
      lines.push(
        csvRow([
          r.bookingRef,
          r.visitDate,
          r.guestName,
          r.guestPhone,
          r.guestEmail,
          r.cottageLabel,
          r.sessionName,
          r.totalGuests,
          fmt2(r.admissionSubtotal),
          fmt2(r.cottageSubtotal),
          fmt2(r.discountAmount),
          fmt2(r.totalAmount),
          fmt2(r.depositRequired),
          fmt2(r.amountPaid),
          fmt2(r.balanceDue),
          r.status,
          r.paymentStatus,
        ])
      );
    }
    const sumResGuests = report.reservationRows.reduce((s, r) => s + r.totalGuests, 0);
    const sumResAdm = report.reservationRows.reduce((s, r) => s + r.admissionSubtotal, 0);
    const sumResCot = report.reservationRows.reduce((s, r) => s + r.cottageSubtotal, 0);
    const sumResDisc = report.reservationRows.reduce((s, r) => s + r.discountAmount, 0);
    const sumResDep = report.reservationRows.reduce((s, r) => s + r.depositRequired, 0);
    lines.push(
      csvRow([
        'TOTAL',
        '',
        `${report.reservationRows.length} Reservation(s)`,
        '',
        '',
        '',
        '',
        sumResGuests,
        fmt2(sumResAdm),
        fmt2(sumResCot),
        fmt2(sumResDisc),
        fmt2(report.kpis.totalReservationAmount),
        fmt2(sumResDep),
        fmt2(report.kpis.totalReservationPaid),
        fmt2(report.kpis.totalReservationBalance),
        '',
        '',
      ])
    );
  }
  lines.push(csvRow([]));

  // Section 5: Admitted Visits Ledger
  lines.push(csvRow(['SECTION 5: ADMITTED VISITS LEDGER']));
  lines.push(
    csvRow([
      'Visit Ref',
      'Visit Date',
      'Guest Name',
      'Cottage',
      'Session',
      'Guests',
      'Admission (PHP)',
      'Cottage (PHP)',
      'Overtime (PHP)',
      'Discount (PHP)',
      'Final Total (PHP)',
      'Status',
    ])
  );
  if (report.visitRows.length === 0) {
    lines.push(csvRow(['No admitted visits recorded for this reporting period.']));
  } else {
    for (const v of report.visitRows) {
      lines.push(
        csvRow([
          v.visitRef,
          v.visitDate,
          v.guestName,
          v.cottageLabel,
          v.sessionName,
          v.totalGuests,
          fmt2(v.admissionSubtotal),
          fmt2(v.cottageSubtotal),
          fmt2(v.overtimeFee),
          fmt2(v.discountAmount),
          fmt2(v.finalTotal),
          v.status,
        ])
      );
    }
    lines.push(
      csvRow([
        'TOTAL',
        '',
        `${report.visitRows.length} Visit(s)`,
        '',
        '',
        report.kpis.totalGuestsServed,
        fmt2(report.kpis.admissionRev),
        fmt2(report.kpis.cottageRev),
        fmt2(report.kpis.overtimeRev),
        fmt2(report.kpis.discountTotal),
        fmt2(report.kpis.netVisitRev),
        '',
      ])
    );
  }
  lines.push(csvRow([]));

  // Section 6: Verified Payments Register
  lines.push(csvRow(['SECTION 6: VERIFIED PAYMENTS REGISTER']));
  lines.push(
    csvRow([
      'Transaction No.',
      'Date / Time',
      'Payment Method',
      'Provider Reference',
      'Status',
      'Amount (PHP)',
      'Notes',
    ])
  );
  if (report.paymentRows.length === 0) {
    lines.push(csvRow(['No verified payments recorded for this reporting period.']));
  } else {
    for (const p of report.paymentRows) {
      lines.push(
        csvRow([
          p.transactionNo,
          p.createdAt,
          p.methodLabel,
          p.providerReference,
          p.status,
          fmt2(p.amount),
          p.notes,
        ])
      );
    }
    lines.push(
      csvRow([
        'TOTAL',
        '',
        `${report.paymentRows.length} Payment(s)`,
        '',
        '',
        fmt2(report.kpis.totalRevenue),
        '',
      ])
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}
