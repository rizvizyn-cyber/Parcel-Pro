import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, FileDown, Lock, Printer, Unlock } from 'lucide-react';
import { motion } from 'motion/react';
import { ParcelProDB } from '../types';
import { formatCurrency, formatNiceDate } from '../utils/format';
import { exportLedgerPdf } from '../utils/pdfExport';
import { SelectDropdown, SelectOption } from './SelectDropdown';

interface ReportsViewProps {
  db: ParcelProDB;
  today: string;
  onToggleLockDay: (date: string) => void;
  onNotifySuccess: (msg: string) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  db,
  today,
  onToggleLockDay,
  onNotifySuccess,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));

  const monthOptions = useMemo<SelectOption[]>(() => {
    const months = new Set<string>();
    const [curYear, curMonth] = today.slice(0, 7).split('-').map(Number);
    for (let i = 0; i < 12; i++) {
      const d = new Date(curYear, curMonth - 1 - i, 1);
      months.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    db.bookings.forEach((b) => months.add(b.date.slice(0, 7)));
    db.parcels.forEach((p) => months.add(p.date.slice(0, 7)));

    return Array.from(months)
      .sort()
      .reverse()
      .map((ym) => {
        const count =
          db.bookings.filter((b) => b.date.startsWith(ym)).length +
          db.parcels.filter((p) => p.date.startsWith(ym)).length;
        const label = new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-GB', {
          month: 'long',
          year: 'numeric',
        });
        return {
          value: ym,
          label,
          hint: count > 0 ? `${count} rec` : undefined,
        };
      });
  }, [db.bookings, db.parcels, today]);

  const shiftMonth = (delta: number) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    const nextYm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (nextYm <= today.slice(0, 7)) {
      setSelectedMonth(nextYm);
    }
  };

  const monthSummary = useMemo(() => {
    const bMonth = db.bookings.filter((x) => x.date.startsWith(selectedMonth));
    const pMonth = db.parcels.filter((x) => x.date.startsWith(selectedMonth));

    const totalBooking = bMonth.reduce((s, x) => s + x.amount, 0);
    const totalCod = pMonth
      .filter((x) => x.type === 'COD')
      .reduce((s, x) => s + x.amount, 0);
    const cash = [...bMonth, ...pMonth]
      .filter((x) => x.pay === 'CASH')
      .reduce((s, x) => s + x.amount, 0);
    const online = [...bMonth, ...pMonth]
      .filter((x) => x.pay === 'ONLINE')
      .reduce((s, x) => s + x.amount, 0);

    return {
      totalIncome: totalBooking + totalCod,
      totalBooking,
      totalCod,
      cash,
      online,
      bookingCount: bMonth.length,
      parcelCount: pMonth.length,
      bMonth,
      pMonth,
    };
  }, [db.bookings, db.parcels, selectedMonth]);

  const dailyHistory = useMemo(() => {
    const allDates = new Set<string>();
    db.bookings.forEach((b) => allDates.add(b.date));
    db.parcels.forEach((p) => allDates.add(p.date));

    return Array.from(allDates)
      .sort()
      .reverse()
      .map((date) => {
        const bDay = db.bookings.filter((x) => x.date === date);
        const pDay = db.parcels.filter((x) => x.date === date);
        const bookingTotal = bDay.reduce((s, x) => s + x.amount, 0);
        const codTotal = pDay
          .filter((x) => x.type === 'COD')
          .reduce((s, x) => s + x.amount, 0);
        return {
          date,
          bookingTotal,
          codTotal,
          count: bDay.length + pDay.length,
          bDay,
          pDay,
          isLocked: db.lockedDays.includes(date),
        };
      });
  }, [db.bookings, db.parcels, db.lockedDays]);

  const handleExportMonthPdf = () => {
    const monthLabel = new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
    });
    exportLedgerPdf({
      title: `Monthly Report — ${monthLabel}`,
      subtitle: `Generated ${formatNiceDate(today)}`,
      filename: `parcel-pro-report-${selectedMonth}.pdf`,
      bookings: monthSummary.bMonth,
      parcels: monthSummary.pMonth,
    });
    onNotifySuccess(`Exported ${selectedMonth} PDF report`);
  };

  const handleExportDayPdf = (date: string) => {
    const bDay = db.bookings.filter((x) => x.date === date);
    const pDay = db.parcels.filter((x) => x.date === date);
    exportLedgerPdf({
      title: `Daily Report — ${formatNiceDate(date)}`,
      subtitle: `Generated ${formatNiceDate(today)}`,
      filename: `parcel-pro-daily-${date}.pdf`,
      bookings: bDay,
      parcels: pDay,
    });
    onNotifySuccess(`Exported PDF for ${formatNiceDate(date)}`);
  };

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
      {/* Monthly Report */}
      <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75 lg:h-[520px]">
        <div className="flex min-h-[72px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              Monthly Report
            </h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Revenue &amp; collection breakdown
            </p>
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-2 no-print">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleExportMonthPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_0_16px_-4px_rgba(14,165,233,0.45)] transition-colors duration-150 hover:bg-sky-700 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export PDF
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </motion.button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mb-5">
            <label htmlFor="report-month-select" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Select Month
            </label>
            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50/90 text-slate-700 transition-colors hover:bg-white dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                <ChevronLeft className="h-4 w-4" />
              </motion.button>
              <div className="min-w-0 flex-1">
                <SelectDropdown
                  id="report-month-select"
                  ariaLabel="Select report month"
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  icon={<Calendar className="h-4 w-4" />}
                  options={monthOptions}
                />
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                disabled={selectedMonth >= today.slice(0, 7)}
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50/90 text-slate-700 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                <ChevronRight className="h-4 w-4" />
              </motion.button>
            </div>
          </div>

          <div className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/80 dark:divide-slate-800/80 dark:border-slate-800/80">
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Income (Bookings + COD)
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {monthSummary.bookingCount} bookings · {monthSummary.parcelCount} parcels
                </p>
              </div>
              <span className="shrink-0 font-mono text-lg font-bold tabular-nums text-sky-600 dark:text-sky-400">
                {formatCurrency(monthSummary.totalIncome)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Bookings Subtotal
              </span>
              <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(monthSummary.totalBooking)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                COD Subtotal
              </span>
              <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(monthSummary.totalCod)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Cash Received
              </span>
              <span className="shrink-0 font-mono text-base font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {formatCurrency(monthSummary.cash)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Online Received
              </span>
              <span className="shrink-0 font-mono text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatCurrency(monthSummary.online)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Previous Days History */}
      <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75 lg:h-[520px]">
        <div className="flex min-h-[72px] shrink-0 items-center justify-between border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              Previous Days History
            </h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Lock closed days or export daily PDF statements
            </p>
          </div>
        </div>

        {dailyHistory.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No history available yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Daily summaries will appear here once bookings or parcels are saved.
            </p>
          </div>
        ) : (
          <div className="flex-1 divide-y divide-slate-200/80 overflow-y-auto dark:divide-slate-800/80">
            {dailyHistory.map((day) => (
              <div
                key={day.date}
                className="flex min-w-0 flex-wrap items-center justify-between gap-3 px-4 py-4 transition-colors hover:bg-slate-50/80 sm:flex-nowrap sm:px-6 dark:hover:bg-slate-800/50"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                    {formatNiceDate(day.date)}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {day.count} entries · Booking: {formatCurrency(day.bookingTotal)} · COD:{' '}
                    {formatCurrency(day.codTotal)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 no-print">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleExportDayPdf(day.date)}
                    aria-label={`Export PDF for ${formatNiceDate(day.date)}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-600"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    PDF
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => onToggleLockDay(day.date)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      day.isLocked
                        ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {day.isLocked ? (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        Locked
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3.5 w-3.5" />
                        Lock Day
                      </>
                    )}
                  </motion.button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
