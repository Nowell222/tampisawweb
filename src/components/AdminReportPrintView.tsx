'use client';

import { TampisawCrest } from '@/components/TampisawCrest';
import { formatPHP } from '@/lib/pricing';
import type { OperationsReportData } from '@/lib/report-export';
import type { ResortSettings } from '@/types/resort';

interface AdminReportPrintViewProps {
  settings: ResortSettings;
  report: OperationsReportData;
}

export function AdminReportPrintView({ settings, report }: AdminReportPrintViewProps) {
  const pct = (ratio: number) => `${(Number(ratio || 0) * 100).toFixed(1)}%`;

  return (
    <article className="hidden print:block bg-white text-[#111827] font-body text-[10px] leading-[1.4]">
      {/* CORPORATE LETTERHEAD */}
      <header className="flex items-start justify-between gap-6 border-b-[2.5px] border-[#16302B] pb-4 mb-5">
        <div className="flex items-start gap-3">
          <TampisawCrest className="h-11 w-11 shrink-0 mt-0.5" color="#16302B" />
          <div>
            <h1 className="font-display text-[19px] font-bold tracking-tight text-[#16302B] leading-tight">
              {settings.resort_name}
            </h1>
            <p className="text-[9.5px] text-[#374151] mt-0.5">{settings.address}</p>
            <p className="text-[9.5px] text-[#374151]">
              {settings.phone} · {settings.email}
            </p>
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.12em] text-[#1F6E66] mt-1">
              Operating Status: {settings.operating_status.toUpperCase()} · {settings.operating_hours_label}
            </p>
          </div>
        </div>

        <div className="w-[245px] shrink-0 border border-[#CBD5D1] bg-[#F8FAF9] px-3 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#16302B] border-b border-[#D7E0DC] pb-1 mb-1.5">
            Operations &amp; Revenue Summary
          </p>
          <div className="space-y-0.5 text-[9px]">
            <div className="flex justify-between gap-2">
              <span className="text-[#4B5563]">Report ID:</span>
              <span className="font-semibold tabular-nums">{report.reportId}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#4B5563]">Period:</span>
              <span className="font-semibold text-right">{report.scopeLabel}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#4B5563]">Prepared By:</span>
              <span className="font-semibold text-right">{report.preparedByName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#4B5563]">Generated:</span>
              <span className="font-medium text-right tabular-nums">{report.generatedAtLabel}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#4B5563]">Currency:</span>
              <span className="font-semibold">{report.currency} (₱)</span>
            </div>
          </div>
        </div>
      </header>

      {/* SECTION 1: EXECUTIVE SUMMARY */}
      <section className="mb-5 break-inside-avoid">
        <h2 className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#16302B] mb-2">
          1. Executive Financial &amp; Operational Summary
        </h2>

        {/* Sharp Corporate KPI Strip */}
        <div className="grid grid-cols-4 border border-[#16302B] divide-x divide-[#CBD5D1] mb-3.5">
          <div className="p-2.5 bg-[#F8FAF9]">
            <p className="text-[8.5px] font-bold uppercase tracking-[0.08em] text-[#4B5563]">
              Verified Collections
            </p>
            <p className="text-[15px] font-bold text-[#16302B] tabular-nums mt-0.5">
              {formatPHP(report.kpis.totalRevenue)}
            </p>
            <p className="text-[8.5px] text-[#6B7280]">
              {report.kpis.paidTxCount} paid transaction(s)
            </p>
          </div>
          <div className="p-2.5">
            <p className="text-[8.5px] font-bold uppercase tracking-[0.08em] text-[#4B5563]">
              Admission Revenue
            </p>
            <p className="text-[15px] font-bold text-[#1F6E66] tabular-nums mt-0.5">
              {formatPHP(report.kpis.admissionRev)}
            </p>
            <p className="text-[8.5px] text-[#6B7280]">From admitted visits</p>
          </div>
          <div className="p-2.5">
            <p className="text-[8.5px] font-bold uppercase tracking-[0.08em] text-[#4B5563]">
              Cottage Revenue
            </p>
            <p className="text-[15px] font-bold text-[#A84F2E] tabular-nums mt-0.5">
              {formatPHP(report.kpis.cottageRev)}
            </p>
            <p className="text-[8.5px] text-[#6B7280]">From admitted visits</p>
          </div>
          <div className="p-2.5">
            <p className="text-[8.5px] font-bold uppercase tracking-[0.08em] text-[#4B5563]">
              Guests Admitted
            </p>
            <p className="text-[15px] font-bold text-[#16302B] tabular-nums mt-0.5">
              {report.kpis.totalGuestsServed}
            </p>
            <p className="text-[8.5px] text-[#6B7280]">
              {report.kpis.visitsCount} visit(s) · {report.kpis.reservationsCount} booking(s)
            </p>
          </div>
        </div>

        {/* Two Side-by-Side Reconciliation Tables */}
        <div className="grid grid-cols-2 gap-4">
          {/* Payment Methods Table */}
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#374151] mb-1">
              Collections by Payment Method
            </p>
            <table className="w-full border-collapse border border-[#CBD5D1] text-[9.2px]">
              <thead>
                <tr className="bg-[#16302B] text-white">
                  <th className="border border-[#16302B] px-2 py-1.5 text-left font-semibold">Method</th>
                  <th className="border border-[#16302B] px-2 py-1.5 text-right font-semibold">Tx</th>
                  <th className="border border-[#16302B] px-2 py-1.5 text-right font-semibold">Amount (PHP)</th>
                  <th className="border border-[#16302B] px-2 py-1.5 text-right font-semibold">Share</th>
                </tr>
              </thead>
              <tbody>
                {report.paymentMethods.map((m, idx) => (
                  <tr key={m.code} className={idx % 2 === 1 ? 'bg-[#F4F6F4]' : 'bg-white'}>
                    <td className="border border-[#D7E0DC] px-2 py-1 font-medium">{m.label}</td>
                    <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums">{m.count}</td>
                    <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums">
                      {formatPHP(m.amount)}
                    </td>
                    <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums">
                      {pct(m.sharePct)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#EAF1EE] font-bold text-[#16302B]">
                  <td className="border border-[#16302B]/40 px-2 py-1.5">TOTAL</td>
                  <td className="border border-[#16302B]/40 px-2 py-1.5 text-right tabular-nums">
                    {report.kpis.paidTxCount}
                  </td>
                  <td className="border border-[#16302B]/40 px-2 py-1.5 text-right tabular-nums">
                    {formatPHP(report.kpis.totalRevenue)}
                  </td>
                  <td className="border border-[#16302B]/40 px-2 py-1.5 text-right tabular-nums">
                    {report.kpis.totalRevenue > 0 ? '100.0%' : '0.0%'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Visit Revenue Reconciliation Table */}
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#374151] mb-1">
              Visit Revenue Reconciliation
            </p>
            <table className="w-full border-collapse border border-[#CBD5D1] text-[9.2px]">
              <thead>
                <tr className="bg-[#16302B] text-white">
                  <th className="border border-[#16302B] px-2 py-1.5 text-left font-semibold">Line Item</th>
                  <th className="border border-[#16302B] px-2 py-1.5 text-right font-semibold">Amount (PHP)</th>
                </tr>
              </thead>
              <tbody>
                <tr className="bg-white">
                  <td className="border border-[#D7E0DC] px-2 py-1">Admission Fees</td>
                  <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums">
                    {formatPHP(report.kpis.admissionRev)}
                  </td>
                </tr>
                <tr className="bg-[#F4F6F4]">
                  <td className="border border-[#D7E0DC] px-2 py-1">Cottage Rentals</td>
                  <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums">
                    {formatPHP(report.kpis.cottageRev)}
                  </td>
                </tr>
                <tr className="bg-white">
                  <td className="border border-[#D7E0DC] px-2 py-1">Overtime / Adjustments</td>
                  <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums">
                    {formatPHP(report.kpis.overtimeRev)}
                  </td>
                </tr>
                <tr className="bg-[#F4F6F4]">
                  <td className="border border-[#D7E0DC] px-2 py-1">Less: Discounts Applied</td>
                  <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums">
                    ({formatPHP(report.kpis.discountTotal)})
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="bg-[#EAF1EE] font-bold text-[#16302B]">
                  <td className="border border-[#16302B]/40 px-2 py-1.5">NET VISIT REVENUE</td>
                  <td className="border border-[#16302B]/40 px-2 py-1.5 text-right tabular-nums">
                    {formatPHP(report.kpis.netVisitRev)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      {/* SECTION 2: COTTAGE UTILIZATION & REVENUE SCHEDULE */}
      <section className="mb-5 break-inside-avoid">
        <h2 className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#16302B] mb-2">
          2. Cottage Utilization &amp; Revenue Schedule
        </h2>
        <table className="w-full border-collapse border border-[#CBD5D1] text-[9px]">
          <thead>
            <tr className="bg-[#16302B] text-white">
              <th className="border border-[#16302B] px-2 py-1.5 text-left font-semibold">Code</th>
              <th className="border border-[#16302B] px-2 py-1.5 text-left font-semibold">Cottage Name</th>
              <th className="border border-[#16302B] px-2 py-1.5 text-left font-semibold">Zone / Cap</th>
              <th className="border border-[#16302B] px-2 py-1.5 text-left font-semibold">Status</th>
              <th className="border border-[#16302B] px-2 py-1.5 text-right font-semibold">Bookings</th>
              <th className="border border-[#16302B] px-2 py-1.5 text-right font-semibold">Admitted Uses</th>
              <th className="border border-[#16302B] px-2 py-1.5 text-right font-semibold">Revenue (PHP)</th>
              <th className="border border-[#16302B] px-2 py-1.5 text-right font-semibold">Share</th>
            </tr>
          </thead>
          <tbody>
            {report.cottageRows.map((row, idx) => (
              <tr
                key={row.id}
                className={`break-inside-avoid ${idx % 2 === 1 ? 'bg-[#F4F6F4]' : 'bg-white'}`}
              >
                <td className="border border-[#D7E0DC] px-2 py-1 font-mono font-semibold text-[#16302B]">
                  {row.code}
                </td>
                <td className="border border-[#D7E0DC] px-2 py-1 font-medium">{row.name}</td>
                <td className="border border-[#D7E0DC] px-2 py-1 text-[#374151]">
                  {row.zone} · {row.maxCapacity} pax
                </td>
                <td className="border border-[#D7E0DC] px-2 py-1">{row.status}</td>
                <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums">
                  {row.reservationsCount}
                </td>
                <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums">
                  {row.visitsCount}
                </td>
                <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums font-medium">
                  {formatPHP(row.revenue)}
                </td>
                <td className="border border-[#D7E0DC] px-2 py-1 text-right tabular-nums">
                  {pct(row.sharePct)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-[#EAF1EE] font-bold text-[#16302B]">
              <td className="border border-[#16302B]/40 px-2 py-1.5" colSpan={4}>
                TOTAL ({report.cottageRows.length} Cottages)
              </td>
              <td className="border border-[#16302B]/40 px-2 py-1.5 text-right tabular-nums">
                {report.cottageTotals.totalReservations}
              </td>
              <td className="border border-[#16302B]/40 px-2 py-1.5 text-right tabular-nums">
                {report.cottageTotals.totalVisits}
              </td>
              <td className="border border-[#16302B]/40 px-2 py-1.5 text-right tabular-nums">
                {formatPHP(report.cottageTotals.totalRevenue)}
              </td>
              <td className="border border-[#16302B]/40 px-2 py-1.5 text-right tabular-nums">
                {report.cottageTotals.totalRevenue > 0 ? '100.0%' : '0.0%'}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      {/* SECTION 3A: RESERVATIONS LEDGER */}
      <section className="mb-5">
        <h2 className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#16302B] mb-2">
          3A. Reservations Summary Ledger ({report.reservationRows.length})
        </h2>
        <table className="w-full border-collapse border border-[#CBD5D1] text-[8.5px]">
          <thead>
            <tr className="bg-[#16302B] text-white">
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Ref</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Date</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Guest</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Cottage</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-right font-semibold">Pax</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-right font-semibold">Total</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-right font-semibold">Paid</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-right font-semibold">Balance</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {report.reservationRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="border border-[#D7E0DC] px-2 py-3 text-center text-[#6B7280] italic">
                  No reservations recorded for this reporting period.
                </td>
              </tr>
            ) : (
              report.reservationRows.map((r, idx) => (
                <tr
                  key={r.bookingRef}
                  className={`break-inside-avoid ${idx % 2 === 1 ? 'bg-[#F4F6F4]' : 'bg-white'}`}
                >
                  <td className="border border-[#D7E0DC] px-1.5 py-1 font-mono font-semibold whitespace-nowrap">
                    {r.bookingRef}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 whitespace-nowrap tabular-nums">
                    {r.visitDate}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1">{r.guestName}</td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1">{r.cottageLabel}</td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 text-right tabular-nums">
                    {r.totalGuests}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 text-right tabular-nums">
                    {formatPHP(r.totalAmount)}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 text-right tabular-nums">
                    {formatPHP(r.amountPaid)}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 text-right tabular-nums">
                    {formatPHP(r.balanceDue)}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 whitespace-nowrap">{r.status}</td>
                </tr>
              ))
            )}
          </tbody>
          {report.reservationRows.length > 0 && (
            <tfoot>
              <tr className="bg-[#EAF1EE] font-bold text-[#16302B]">
                <td className="border border-[#16302B]/40 px-1.5 py-1.5" colSpan={4}>
                  TOTAL ({report.reservationRows.length} Reservation(s))
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5 text-right tabular-nums">
                  {report.reservationRows.reduce((s, r) => s + r.totalGuests, 0)}
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5 text-right tabular-nums">
                  {formatPHP(report.kpis.totalReservationAmount)}
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5 text-right tabular-nums">
                  {formatPHP(report.kpis.totalReservationPaid)}
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5 text-right tabular-nums">
                  {formatPHP(report.kpis.totalReservationBalance)}
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5" />
              </tr>
            </tfoot>
          )}
        </table>
      </section>

      {/* SECTION 3B: ADMITTED VISITS LEDGER */}
      <section className="mb-5">
        <h2 className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#16302B] mb-2">
          3B. Admitted Visits Ledger ({report.visitRows.length})
        </h2>
        <table className="w-full border-collapse border border-[#CBD5D1] text-[8.5px]">
          <thead>
            <tr className="bg-[#16302B] text-white">
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Visit Ref</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Date</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Guest</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Cottage</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-right font-semibold">Pax</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-right font-semibold">Admission</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-right font-semibold">Cottage</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-right font-semibold">Overtime</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-right font-semibold">Final Total</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {report.visitRows.length === 0 ? (
              <tr>
                <td colSpan={10} className="border border-[#D7E0DC] px-2 py-3 text-center text-[#6B7280] italic">
                  No admitted visits recorded for this reporting period.
                </td>
              </tr>
            ) : (
              report.visitRows.map((v, idx) => (
                <tr
                  key={v.visitRef}
                  className={`break-inside-avoid ${idx % 2 === 1 ? 'bg-[#F4F6F4]' : 'bg-white'}`}
                >
                  <td className="border border-[#D7E0DC] px-1.5 py-1 font-mono font-semibold whitespace-nowrap">
                    {v.visitRef}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 whitespace-nowrap tabular-nums">
                    {v.visitDate}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1">{v.guestName}</td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1">{v.cottageLabel}</td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 text-right tabular-nums">
                    {v.totalGuests}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 text-right tabular-nums">
                    {formatPHP(v.admissionSubtotal)}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 text-right tabular-nums">
                    {formatPHP(v.cottageSubtotal)}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 text-right tabular-nums">
                    {formatPHP(v.overtimeFee)}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 text-right tabular-nums font-medium">
                    {formatPHP(v.finalTotal)}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 whitespace-nowrap">{v.status}</td>
                </tr>
              ))
            )}
          </tbody>
          {report.visitRows.length > 0 && (
            <tfoot>
              <tr className="bg-[#EAF1EE] font-bold text-[#16302B]">
                <td className="border border-[#16302B]/40 px-1.5 py-1.5" colSpan={4}>
                  TOTAL ({report.visitRows.length} Visit(s))
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5 text-right tabular-nums">
                  {report.kpis.totalGuestsServed}
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5 text-right tabular-nums">
                  {formatPHP(report.kpis.admissionRev)}
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5 text-right tabular-nums">
                  {formatPHP(report.kpis.cottageRev)}
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5 text-right tabular-nums">
                  {formatPHP(report.kpis.overtimeRev)}
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5 text-right tabular-nums">
                  {formatPHP(report.kpis.netVisitRev)}
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5" />
              </tr>
            </tfoot>
          )}
        </table>
      </section>

      {/* SECTION 3C: VERIFIED PAYMENTS REGISTER */}
      <section className="mb-6">
        <h2 className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#16302B] mb-2">
          3C. Verified Payments Register ({report.paymentRows.length})
        </h2>
        <table className="w-full border-collapse border border-[#CBD5D1] text-[8.5px]">
          <thead>
            <tr className="bg-[#16302B] text-white">
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Transaction No.</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Date / Time</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Method</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Provider Ref.</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-left font-semibold">Status</th>
              <th className="border border-[#16302B] px-1.5 py-1.5 text-right font-semibold">Amount (PHP)</th>
            </tr>
          </thead>
          <tbody>
            {report.paymentRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="border border-[#D7E0DC] px-2 py-3 text-center text-[#6B7280] italic">
                  No verified payments recorded for this reporting period.
                </td>
              </tr>
            ) : (
              report.paymentRows.map((p, idx) => (
                <tr
                  key={p.transactionNo}
                  className={`break-inside-avoid ${idx % 2 === 1 ? 'bg-[#F4F6F4]' : 'bg-white'}`}
                >
                  <td className="border border-[#D7E0DC] px-1.5 py-1 font-mono font-semibold whitespace-nowrap">
                    {p.transactionNo}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 whitespace-nowrap tabular-nums">
                    {p.createdAt}
                  </td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1">{p.methodLabel}</td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 font-mono">{p.providerReference}</td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1">{p.status}</td>
                  <td className="border border-[#D7E0DC] px-1.5 py-1 text-right tabular-nums font-medium">
                    {formatPHP(p.amount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {report.paymentRows.length > 0 && (
            <tfoot>
              <tr className="bg-[#EAF1EE] font-bold text-[#16302B]">
                <td className="border border-[#16302B]/40 px-1.5 py-1.5" colSpan={5}>
                  TOTAL ({report.paymentRows.length} Verified Payment(s))
                </td>
                <td className="border border-[#16302B]/40 px-1.5 py-1.5 text-right tabular-nums">
                  {formatPHP(report.kpis.totalRevenue)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </section>

      {/* SECTION 4: SIGN-OFF & FOOTER */}
      <footer className="break-inside-avoid border-t-[1.5px] border-[#16302B] pt-4 mt-6">
        <div className="grid grid-cols-2 gap-10 mb-4">
          <div>
            <p className="text-[8.5px] font-bold uppercase tracking-[0.08em] text-[#4B5563] mb-6">
              Prepared By
            </p>
            <div className="border-b border-[#16302B] pb-0.5">
              <p className="text-[10px] font-semibold text-[#16302B]">{report.preparedByName}</p>
            </div>
            <p className="text-[8.5px] text-[#6B7280] mt-0.5">
              Resort Manager / Administrator{report.preparedByEmail ? ` · ${report.preparedByEmail}` : ''}
            </p>
          </div>
          <div>
            <p className="text-[8.5px] font-bold uppercase tracking-[0.08em] text-[#4B5563] mb-6">
              Reviewed &amp; Approved By
            </p>
            <div className="border-b border-[#16302B] pb-0.5 min-h-[16px]" />
            <p className="text-[8.5px] text-[#6B7280] mt-0.5">
              Authorized Signatory / General Manager · Date: _______________
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between text-[8px] text-[#6B7280] border-t border-[#D7E0DC] pt-2">
          <span>
            {settings.resort_name} · Confidential Internal Management Report (Non-BIR Reference)
          </span>
          <span className="tabular-nums">
            {report.reportId} · Generated {report.generatedAtLabel}
          </span>
        </div>
      </footer>
    </article>
  );
}
