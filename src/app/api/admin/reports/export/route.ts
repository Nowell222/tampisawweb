import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { getTodayManilaISO } from '@/lib/pricing';
import { buildOperationsReport, type ReportScope } from '@/lib/report-export';
import type { Payment, Reservation, Visit } from '@/types/resort';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PINE = 'FF16302B';
const PINE_LIGHT = 'FFEAF1EE';
const ZEBRA = 'FFF4F6F4';
const BORDER_COLOR = 'FFD7E0DC';
const BORDER_DARK = 'FF16302B';
const WHITE = 'FFFFFFFF';
const PHP_FMT = '"₱"#,##0.00';
const INT_FMT = '#,##0';
const PCT_FMT = '0.0%';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDER_COLOR } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

const TOTAL_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDER_DARK } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'double', color: { argb: BORDER_DARK } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

function styleTitleBanner(
  sheet: ExcelJS.Worksheet,
  colCount: number,
  resortName: string,
  subtitle: string,
  metaLine: string
) {
  sheet.mergeCells(1, 1, 1, colCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = resortName.toUpperCase();
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: WHITE } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PINE } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 28;

  sheet.mergeCells(2, 1, 2, colCount);
  const subCell = sheet.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: PINE } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PINE_LIGHT } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 20;

  sheet.mergeCells(3, 1, 3, colCount);
  const metaCell = sheet.getCell(3, 1);
  metaCell.value = metaLine;
  metaCell.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF4B5563' } };
  metaCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(3).height = 17;
}

function styleHeaderRow(row: ExcelJS.Row, colCount: number, rightAlignCols: number[] = []) {
  row.height = 22;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PINE } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: rightAlignCols.includes(c) ? 'right' : 'left',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: BORDER_DARK } },
      left: { style: 'thin', color: { argb: BORDER_DARK } },
      bottom: { style: 'thin', color: { argb: BORDER_DARK } },
      right: { style: 'thin', color: { argb: BORDER_DARK } },
    };
  }
}

function styleDataRow(
  row: ExcelJS.Row,
  colCount: number,
  isZebra: boolean,
  formats: Record<number, string> = {},
  rightAlignCols: number[] = []
) {
  row.height = 19;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF111827' } };
    if (isZebra) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
    }
    if (formats[c]) {
      cell.numFmt = formats[c];
    }
    cell.alignment = {
      vertical: 'middle',
      horizontal: rightAlignCols.includes(c) ? 'right' : 'left',
    };
    cell.border = THIN_BORDER;
  }
}

function styleTotalRow(
  row: ExcelJS.Row,
  colCount: number,
  formats: Record<number, string> = {},
  rightAlignCols: number[] = []
) {
  row.height = 22;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: PINE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PINE_LIGHT } };
    if (formats[c]) {
      cell.numFmt = formats[c];
    }
    cell.alignment = {
      vertical: 'middle',
      horizontal: rightAlignCols.includes(c) ? 'right' : 'left',
    };
    cell.border = TOTAL_BORDER;
  }
}

export async function GET(request: Request) {
  const { userId, profile } = await getCurrentUserProfile();
  if (!userId || !profile) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (profile.role !== 'admin') {
    return NextResponse.json({ error: 'Administrator privileges required.' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const rawScope = searchParams.get('scope');
  const scope: ReportScope = rawScope === 'today' ? 'today' : 'all';
  const today = getTodayManilaISO();

  const [data, supabase] = await Promise.all([getPublicResortData(), createClient()]);
  const [resQ, visitsQ, payQ] = await Promise.all([
    supabase.from('reservations').select('*').order('created_at', { ascending: false }).limit(200),
    supabase.from('visits').select('*').order('created_at', { ascending: false }).limit(200),
    supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(250),
  ]);

  const report = buildOperationsReport({
    settings: data.settings,
    adminProfile: profile,
    scope,
    today,
    cottages: data.cottages,
    sessions: data.sessions,
    reservations: (resQ.data ?? []) as Reservation[],
    visits: (visitsQ.data ?? []) as Visit[],
    payments: (payQ.data ?? []) as Payment[],
  });

  const metaLine = `Report ID: ${report.reportId}  |  Period: ${report.scopeLabel}  |  Prepared By: ${report.preparedByName}  |  Generated: ${report.generatedAtLabel}  |  Internal Report (Non-BIR Reference)`;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = report.preparedByName;
  workbook.created = new Date(report.generatedAtISO);
  workbook.modified = new Date(report.generatedAtISO);

  // =========================================================================
  // SHEET 1: EXECUTIVE SUMMARY
  // =========================================================================
  const summarySheet = workbook.addWorksheet('Executive Summary', {
    views: [{ showGridLines: true }],
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  summarySheet.columns = [
    { width: 32 },
    { width: 18 },
    { width: 20 },
    { width: 16 },
  ];
  styleTitleBanner(
    summarySheet,
    4,
    data.settings.resort_name,
    'OPERATIONS & REVENUE SUMMARY REPORT',
    metaLine
  );

  // Metadata block
  const metaRows: Array<[string, string]> = [
    ['Report ID', report.reportId],
    ['Reporting Scope', report.scopeLabel],
    ['Operating Status', `${data.settings.operating_status.toUpperCase()} · ${data.settings.operating_hours_label}`],
    ['Prepared By', report.preparedByEmail ? `${report.preparedByName} (${report.preparedByEmail})` : report.preparedByName],
    ['Generated At', report.generatedAtLabel],
    ['Currency', `${report.currency} (₱)`],
  ];
  let r = 5;
  for (const [k, v] of metaRows) {
    const row = summarySheet.getRow(r);
    row.height = 18;
    row.getCell(1).value = k;
    row.getCell(1).font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF374151' } };
    row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
    row.getCell(1).border = THIN_BORDER;
    summarySheet.mergeCells(r, 2, r, 4);
    row.getCell(2).value = v;
    row.getCell(2).font = { name: 'Calibri', size: 9.5, color: { argb: 'FF111827' } };
    row.getCell(2).border = THIN_BORDER;
    r++;
  }

  // Executive KPI Table
  r += 1;
  summarySheet.mergeCells(r, 1, r, 4);
  summarySheet.getCell(r, 1).value = '1. EXECUTIVE FINANCIAL & OPERATIONAL KPI SUMMARY';
  summarySheet.getCell(r, 1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: PINE } };
  summarySheet.getRow(r).height = 20;
  r++;

  const kpiHeader = summarySheet.getRow(r);
  kpiHeader.values = ['Metric', 'Value', 'Unit / Basis', 'Notes'];
  styleHeaderRow(kpiHeader, 4, [2]);
  r++;

  const kpiItems: Array<[string, number, string, string, string]> = [
    ['Verified Collections', report.kpis.totalRevenue, PHP_FMT, 'PHP', `${report.kpis.paidTxCount} paid transaction(s)`],
    ['Admission Revenue', report.kpis.admissionRev, PHP_FMT, 'PHP', 'From admitted visits'],
    ['Cottage Revenue', report.kpis.cottageRev, PHP_FMT, 'PHP', 'From admitted visits'],
    ['Overtime / Checkout Fees', report.kpis.overtimeRev, PHP_FMT, 'PHP', 'Checkout adjustments'],
    ['Discounts Applied', report.kpis.discountTotal, PHP_FMT, 'PHP', 'Verified deductions'],
    ['Net Visit Revenue', report.kpis.netVisitRev, PHP_FMT, 'PHP', `${report.kpis.visitsCount} admitted visit(s)`],
    ['Guests Admitted', report.kpis.totalGuestsServed, INT_FMT, 'Guests', 'Total headcount served'],
    ['Reservations in Scope', report.kpis.reservationsCount, INT_FMT, 'Bookings', `${report.kpis.activeReservationsCount} active`],
    ['Reservations Gross Value', report.kpis.totalReservationAmount, PHP_FMT, 'PHP', 'Total booked value'],
    ['Reservations Amount Paid', report.kpis.totalReservationPaid, PHP_FMT, 'PHP', 'Deposits / settlements'],
    ['Reservations Balance Due', report.kpis.totalReservationBalance, PHP_FMT, 'PHP', 'Outstanding receivables'],
  ];

  kpiItems.forEach(([label, val, numFmt, unit, note], idx) => {
    const row = summarySheet.getRow(r);
    row.values = [label, val, unit, note];
    styleDataRow(row, 4, idx % 2 === 1, { 2: numFmt }, [2]);
    r++;
  });

  // Payment Method Table with live SUM formulas
  r += 1;
  summarySheet.mergeCells(r, 1, r, 4);
  summarySheet.getCell(r, 1).value = '2. COLLECTIONS BY PAYMENT METHOD';
  summarySheet.getCell(r, 1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: PINE } };
  summarySheet.getRow(r).height = 20;
  r++;

  const pmHeader = summarySheet.getRow(r);
  pmHeader.values = ['Payment Method', 'Transactions', 'Amount (PHP)', 'Share (%)'];
  styleHeaderRow(pmHeader, 4, [2, 3, 4]);
  r++;

  const pmStartRow = r;
  const pmEndRow = pmStartRow + report.paymentMethods.length - 1;
  const pmTotalRowIdx = pmEndRow + 1;

  report.paymentMethods.forEach((m, idx) => {
    const row = summarySheet.getRow(r);
    row.getCell(1).value = m.label;
    row.getCell(2).value = m.count;
    row.getCell(3).value = m.amount;
    row.getCell(4).value = {
      formula: `IF(C${pmTotalRowIdx}>0,C${r}/C${pmTotalRowIdx},0)`,
      result: m.sharePct,
    };
    styleDataRow(row, 4, idx % 2 === 1, { 2: INT_FMT, 3: PHP_FMT, 4: PCT_FMT }, [2, 3, 4]);
    r++;
  });

  const pmTotalRow = summarySheet.getRow(r);
  pmTotalRow.getCell(1).value = 'TOTAL';
  pmTotalRow.getCell(2).value = {
    formula: `SUM(B${pmStartRow}:B${pmEndRow})`,
    result: report.kpis.paidTxCount,
  };
  pmTotalRow.getCell(3).value = {
    formula: `SUM(C${pmStartRow}:C${pmEndRow})`,
    result: report.kpis.totalRevenue,
  };
  pmTotalRow.getCell(4).value = {
    formula: `IF(C${pmTotalRowIdx}>0,SUM(D${pmStartRow}:D${pmEndRow}),0)`,
    result: report.kpis.totalRevenue > 0 ? 1 : 0,
  };
  styleTotalRow(pmTotalRow, 4, { 2: INT_FMT, 3: PHP_FMT, 4: PCT_FMT }, [2, 3, 4]);
  r++;

  // Visit Revenue Breakdown Table with SUM formula
  r += 1;
  summarySheet.mergeCells(r, 1, r, 4);
  summarySheet.getCell(r, 1).value = '3. VISIT REVENUE RECONCILIATION';
  summarySheet.getCell(r, 1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: PINE } };
  summarySheet.getRow(r).height = 20;
  r++;

  const vrHeader = summarySheet.getRow(r);
  summarySheet.mergeCells(r, 1, r, 2);
  vrHeader.getCell(1).value = 'Line Item';
  vrHeader.getCell(3).value = 'Amount (PHP)';
  vrHeader.getCell(4).value = 'Notes';
  styleHeaderRow(vrHeader, 4, [3]);
  r++;

  const vrStart = r;
  const vrItems: Array<[string, number, string]> = [
    ['Admission Fees', report.kpis.admissionRev, 'Positive revenue'],
    ['Cottage Rentals', report.kpis.cottageRev, 'Positive revenue'],
    ['Overtime / Adjustments', report.kpis.overtimeRev, 'Checkout add-ons'],
    ['Less: Discounts Applied', -Math.abs(report.kpis.discountTotal), 'Deductions'],
  ];
  vrItems.forEach(([label, val, note], idx) => {
    const row = summarySheet.getRow(r);
    summarySheet.mergeCells(r, 1, r, 2);
    row.getCell(1).value = label;
    row.getCell(3).value = val;
    row.getCell(4).value = note;
    styleDataRow(row, 4, idx % 2 === 1, { 3: PHP_FMT }, [3]);
    r++;
  });
  const vrEnd = r - 1;
  const vrTotalRow = summarySheet.getRow(r);
  summarySheet.mergeCells(r, 1, r, 2);
  vrTotalRow.getCell(1).value = 'NET VISIT REVENUE';
  vrTotalRow.getCell(3).value = {
    formula: `SUM(C${vrStart}:C${vrEnd})`,
    result: report.kpis.netVisitRev,
  };
  vrTotalRow.getCell(4).value = '';
  styleTotalRow(vrTotalRow, 4, { 3: PHP_FMT }, [3]);

  // =========================================================================
  // SHEET 2: COTTAGE UTILIZATION
  // =========================================================================
  const cotSheet = workbook.addWorksheet('Cottage Utilization', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  cotSheet.columns = [
    { width: 10 },
    { width: 28 },
    { width: 18 },
    { width: 16 },
    { width: 10 },
    { width: 14 },
    { width: 14 },
    { width: 12 },
    { width: 13 },
    { width: 14 },
    { width: 20 },
    { width: 13 },
  ];
  styleTitleBanner(cotSheet, 12, data.settings.resort_name, 'COTTAGE UTILIZATION & REVENUE SCHEDULE', metaLine);
  const cotHeaderRow = cotSheet.getRow(5);
  cotHeaderRow.values = [
    'Code',
    'Cottage Name',
    'Category',
    'Zone',
    'Max Cap',
    'Status',
    'Advance',
    'Walk-In',
    'Bookings',
    'Admitted Uses',
    'Cottage Revenue (PHP)',
    'Share (%)',
  ];
  styleHeaderRow(cotHeaderRow, 12, [5, 9, 10, 11, 12]);
  cotSheet.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: 12 } };

  const cotStart = 6;
  const cotTotalIdx = cotStart + report.cottageRows.length;
  report.cottageRows.forEach((c, idx) => {
    const rowNum = cotStart + idx;
    const row = cotSheet.getRow(rowNum);
    row.values = [
      c.code,
      c.name,
      c.category,
      c.zone,
      c.maxCapacity,
      c.status,
      c.reservationEligible ? 'Enabled' : 'Disabled',
      c.walkinEligible ? 'Enabled' : 'Disabled',
      c.reservationsCount,
      c.visitsCount,
      c.revenue,
      { formula: `IF(K${cotTotalIdx}>0,K${rowNum}/K${cotTotalIdx},0)`, result: c.sharePct },
    ];
    styleDataRow(
      row,
      12,
      idx % 2 === 1,
      { 5: INT_FMT, 9: INT_FMT, 10: INT_FMT, 11: PHP_FMT, 12: PCT_FMT },
      [5, 9, 10, 11, 12]
    );
  });

  if (report.cottageRows.length > 0) {
    const cotEnd = cotTotalIdx - 1;
    const cotTotal = cotSheet.getRow(cotTotalIdx);
    cotSheet.mergeCells(cotTotalIdx, 1, cotTotalIdx, 8);
    cotTotal.getCell(1).value = `TOTAL (${report.cottageRows.length} Cottages)`;
    cotTotal.getCell(9).value = {
      formula: `SUM(I${cotStart}:I${cotEnd})`,
      result: report.cottageTotals.totalReservations,
    };
    cotTotal.getCell(10).value = {
      formula: `SUM(J${cotStart}:J${cotEnd})`,
      result: report.cottageTotals.totalVisits,
    };
    cotTotal.getCell(11).value = {
      formula: `SUM(K${cotStart}:K${cotEnd})`,
      result: report.cottageTotals.totalRevenue,
    };
    cotTotal.getCell(12).value = {
      formula: `IF(K${cotTotalIdx}>0,SUM(L${cotStart}:L${cotEnd}),0)`,
      result: report.cottageTotals.totalRevenue > 0 ? 1 : 0,
    };
    styleTotalRow(
      cotTotal,
      12,
      { 9: INT_FMT, 10: INT_FMT, 11: PHP_FMT, 12: PCT_FMT },
      [9, 10, 11, 12]
    );
  }

  // =========================================================================
  // SHEET 3: RESERVATIONS LEDGER
  // =========================================================================
  const resSheet = workbook.addWorksheet('Reservations', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  resSheet.columns = [
    { width: 17 },
    { width: 12 },
    { width: 22 },
    { width: 16 },
    { width: 26 },
    { width: 20 },
    { width: 8 },
    { width: 15 },
    { width: 15 },
    { width: 14 },
    { width: 16 },
    { width: 15 },
    { width: 15 },
    { width: 15 },
    { width: 18 },
    { width: 16 },
  ];
  styleTitleBanner(resSheet, 16, data.settings.resort_name, 'RESERVATIONS LEDGER', metaLine);
  const resHeader = resSheet.getRow(5);
  resHeader.values = [
    'Booking Ref',
    'Visit Date',
    'Guest Name',
    'Phone',
    'Cottage',
    'Session',
    'Guests',
    'Admission',
    'Cottage Fee',
    'Discount',
    'Total Amount',
    'Deposit Req.',
    'Amount Paid',
    'Balance Due',
    'Status',
    'Payment Status',
  ];
  styleHeaderRow(resHeader, 16, [7, 8, 9, 10, 11, 12, 13, 14]);
  resSheet.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: 16 } };

  if (report.reservationRows.length === 0) {
    resSheet.mergeCells(6, 1, 6, 16);
    const emptyCell = resSheet.getCell(6, 1);
    emptyCell.value = 'No reservations recorded for this reporting period.';
    emptyCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF6B7280' } };
    emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
    emptyCell.border = THIN_BORDER;
    resSheet.getRow(6).height = 24;
  } else {
    const start = 6;
    report.reservationRows.forEach((rowItem, idx) => {
      const row = resSheet.getRow(start + idx);
      row.values = [
        rowItem.bookingRef,
        rowItem.visitDate,
        rowItem.guestName,
        rowItem.guestPhone,
        rowItem.cottageLabel,
        rowItem.sessionName,
        rowItem.totalGuests,
        rowItem.admissionSubtotal,
        rowItem.cottageSubtotal,
        rowItem.discountAmount,
        rowItem.totalAmount,
        rowItem.depositRequired,
        rowItem.amountPaid,
        rowItem.balanceDue,
        rowItem.status,
        rowItem.paymentStatus,
      ];
      styleDataRow(
        row,
        16,
        idx % 2 === 1,
        {
          7: INT_FMT,
          8: PHP_FMT,
          9: PHP_FMT,
          10: PHP_FMT,
          11: PHP_FMT,
          12: PHP_FMT,
          13: PHP_FMT,
          14: PHP_FMT,
        },
        [7, 8, 9, 10, 11, 12, 13, 14]
      );
    });
    const end = start + report.reservationRows.length - 1;
    const tot = resSheet.getRow(end + 1);
    resSheet.mergeCells(end + 1, 1, end + 1, 6);
    tot.getCell(1).value = `TOTAL (${report.reservationRows.length} Reservation(s))`;
    tot.getCell(7).value = { formula: `SUM(G${start}:G${end})` };
    tot.getCell(8).value = { formula: `SUM(H${start}:H${end})` };
    tot.getCell(9).value = { formula: `SUM(I${start}:I${end})` };
    tot.getCell(10).value = { formula: `SUM(J${start}:J${end})` };
    tot.getCell(11).value = { formula: `SUM(K${start}:K${end})`, result: report.kpis.totalReservationAmount };
    tot.getCell(12).value = { formula: `SUM(L${start}:L${end})` };
    tot.getCell(13).value = { formula: `SUM(M${start}:M${end})`, result: report.kpis.totalReservationPaid };
    tot.getCell(14).value = { formula: `SUM(N${start}:N${end})`, result: report.kpis.totalReservationBalance };
    styleTotalRow(
      tot,
      16,
      {
        7: INT_FMT,
        8: PHP_FMT,
        9: PHP_FMT,
        10: PHP_FMT,
        11: PHP_FMT,
        12: PHP_FMT,
        13: PHP_FMT,
        14: PHP_FMT,
      },
      [7, 8, 9, 10, 11, 12, 13, 14]
    );
  }

  // =========================================================================
  // SHEET 4: ADMITTED VISITS LEDGER
  // =========================================================================
  const visSheet = workbook.addWorksheet('Admitted Visits', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  visSheet.columns = [
    { width: 17 },
    { width: 12 },
    { width: 22 },
    { width: 26 },
    { width: 20 },
    { width: 8 },
    { width: 15 },
    { width: 15 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
    { width: 14 },
  ];
  styleTitleBanner(visSheet, 12, data.settings.resort_name, 'ADMITTED VISITS LEDGER', metaLine);
  const visHeader = visSheet.getRow(5);
  visHeader.values = [
    'Visit Ref',
    'Visit Date',
    'Guest Name',
    'Cottage',
    'Session',
    'Guests',
    'Admission',
    'Cottage Fee',
    'Overtime',
    'Discount',
    'Final Total',
    'Status',
  ];
  styleHeaderRow(visHeader, 12, [6, 7, 8, 9, 10, 11]);
  visSheet.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: 12 } };

  if (report.visitRows.length === 0) {
    visSheet.mergeCells(6, 1, 6, 12);
    const emptyCell = visSheet.getCell(6, 1);
    emptyCell.value = 'No admitted visits recorded for this reporting period.';
    emptyCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF6B7280' } };
    emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
    emptyCell.border = THIN_BORDER;
    visSheet.getRow(6).height = 24;
  } else {
    const start = 6;
    report.visitRows.forEach((v, idx) => {
      const row = visSheet.getRow(start + idx);
      row.values = [
        v.visitRef,
        v.visitDate,
        v.guestName,
        v.cottageLabel,
        v.sessionName,
        v.totalGuests,
        v.admissionSubtotal,
        v.cottageSubtotal,
        v.overtimeFee,
        v.discountAmount,
        v.finalTotal,
        v.status,
      ];
      styleDataRow(
        row,
        12,
        idx % 2 === 1,
        { 6: INT_FMT, 7: PHP_FMT, 8: PHP_FMT, 9: PHP_FMT, 10: PHP_FMT, 11: PHP_FMT },
        [6, 7, 8, 9, 10, 11]
      );
    });
    const end = start + report.visitRows.length - 1;
    const tot = visSheet.getRow(end + 1);
    visSheet.mergeCells(end + 1, 1, end + 1, 5);
    tot.getCell(1).value = `TOTAL (${report.visitRows.length} Visit(s))`;
    tot.getCell(6).value = { formula: `SUM(F${start}:F${end})`, result: report.kpis.totalGuestsServed };
    tot.getCell(7).value = { formula: `SUM(G${start}:G${end})`, result: report.kpis.admissionRev };
    tot.getCell(8).value = { formula: `SUM(H${start}:H${end})`, result: report.kpis.cottageRev };
    tot.getCell(9).value = { formula: `SUM(I${start}:I${end})`, result: report.kpis.overtimeRev };
    tot.getCell(10).value = { formula: `SUM(J${start}:J${end})`, result: report.kpis.discountTotal };
    tot.getCell(11).value = { formula: `SUM(K${start}:K${end})`, result: report.kpis.netVisitRev };
    styleTotalRow(
      tot,
      12,
      { 6: INT_FMT, 7: PHP_FMT, 8: PHP_FMT, 9: PHP_FMT, 10: PHP_FMT, 11: PHP_FMT },
      [6, 7, 8, 9, 10, 11]
    );
  }

  // =========================================================================
  // SHEET 5: PAYMENTS LEDGER
  // =========================================================================
  const paySheet = workbook.addWorksheet('Payments Ledger', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  paySheet.columns = [
    { width: 20 },
    { width: 22 },
    { width: 16 },
    { width: 22 },
    { width: 14 },
    { width: 18 },
    { width: 34 },
  ];
  styleTitleBanner(paySheet, 7, data.settings.resort_name, 'VERIFIED PAYMENTS REGISTER', metaLine);
  const payHeader = paySheet.getRow(5);
  payHeader.values = [
    'Transaction No.',
    'Timestamp',
    'Method',
    'Provider Ref.',
    'Status',
    'Amount (PHP)',
    'Notes',
  ];
  styleHeaderRow(payHeader, 7, [6]);
  paySheet.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: 7 } };

  if (report.paymentRows.length === 0) {
    paySheet.mergeCells(6, 1, 6, 7);
    const emptyCell = paySheet.getCell(6, 1);
    emptyCell.value = 'No verified payments recorded for this reporting period.';
    emptyCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF6B7280' } };
    emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
    emptyCell.border = THIN_BORDER;
    paySheet.getRow(6).height = 24;
  } else {
    const start = 6;
    report.paymentRows.forEach((p, idx) => {
      const row = paySheet.getRow(start + idx);
      row.values = [
        p.transactionNo,
        p.createdAt,
        p.methodLabel,
        p.providerReference,
        p.status,
        p.amount,
        p.notes,
      ];
      styleDataRow(row, 7, idx % 2 === 1, { 6: PHP_FMT }, [6]);
    });
    const end = start + report.paymentRows.length - 1;
    const tot = paySheet.getRow(end + 1);
    paySheet.mergeCells(end + 1, 1, end + 1, 5);
    tot.getCell(1).value = `TOTAL (${report.paymentRows.length} Verified Payment(s))`;
    tot.getCell(6).value = { formula: `SUM(F${start}:F${end})`, result: report.kpis.totalRevenue };
    styleTotalRow(tot, 7, { 6: PHP_FMT }, [6]);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const filename = `tampisaw-operations-report-${scope}-${today}.xlsx`;

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
