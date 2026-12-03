import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  FileDown,
  Filter,
  Lock,
  Minus,
  Pencil,
  Plus,
  Unlock,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BookingRecord, ParcelProDB, ParcelRecord, TabId } from '../types';
import { calculateTrend, formatCurrency, formatNiceDate, getDaysAgoStr } from '../utils/format';
import { exportLedgerPdf } from '../utils/pdfExport';
import { SelectDropdown } from './SelectDropdown';

type TxFilter = 'all' | 'bookings' | 'parcels' | 'cash' | 'online';

interface DashboardViewProps {
  db: ParcelProDB;
  today: string;
  dailyTarget: number;
  onNavigate: (tab: TabId) => void;
  onEditBooking: (booking: BookingRecord) => void;
  onEditParcel: (parcel: ParcelRecord) => void;
  onToggleLockDay: (date: string) => void;
  onNotifySuccess: (msg: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  today,
  dailyTarget,
  onNavigate,
  onEditBooking,
  onEditParcel,
  onToggleLockDay,
  onNotifySuccess,
}) => {
  const [selectedHeatmapDay, setSelectedHeatmapDay] = useState<string>(today);
  const [txFilter, setTxFilter] = useState<TxFilter>('all');
  const prevTodayRef = React.useRef(today);
  React.useEffect(() => {
    if (today !== prevTodayRef.current) {
      prevTodayRef.current = today;
      setSelectedHeatmapDay(today);
    }
  }, [today]);

  const todayStats = useMemo(() => {
    const bToday = db.bookings.filter((x) => x.date === today);
    const pToday = db.parcels.filter((x) => x.date === today);

    const totalBooking = bToday.reduce((sum, x) => sum + x.amount, 0);
    const totalCod = pToday
      .filter((x) => x.type === 'COD')
      .reduce((sum, x) => sum + x.amount, 0);
    const totalCash = [...bToday, ...pToday]
      .filter((x) => x.pay === 'CASH')
      .reduce((sum, x) => sum + x.amount, 0);
    const totalOnline = [...bToday, ...pToday]
      .filter((x) => x.pay === 'ONLINE')
      .reduce((sum, x) => sum + x.amount, 0);

    const lastWeekDate = getDaysAgoStr(7);
    const lastWeekCod = db.parcels
      .filter((x) => x.date === lastWeekDate && x.type === 'COD')
      .reduce((sum, x) => sum + x.amount, 0);
    const codTrend = calculateTrend(totalCod, lastWeekCod);

    const targetPct = dailyTarget > 0 ? Math.min(100, Math.round((totalBooking / dailyTarget) * 100)) : 0;

    const recent = [
      ...bToday.map((item) => ({ kind: 'Booking' as const, sortId: item.id, item })),
      ...pToday.map((item) => ({ kind: 'Parcel' as const, sortId: item.id, item })),
    ].sort((a, b) => b.sortId.localeCompare(a.sortId));

    return {
      totalBooking,
      totalCod,
      totalCash,
      totalOnline,
      codTrend,
      targetPct,
      bookingCount: bToday.length,
      parcelCount: pToday.length,
      recent,
    };
  }, [db.bookings, db.parcels, today, dailyTarget]);

  const heatmapData = useMemo(() => {
    const base = new Date(`${today}T00:00:00`);
    const year = base.getFullYear();
    const month = base.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = new Date(year, month, 1).getDay();
    const monthLabel = base.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

    const cells = [];
    let monthBookings = 0;
    let monthCod = 0;
    let activeDays = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const ds = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const bDay = db.bookings.filter((x) => x.date === ds);
      const pDay = db.parcels.filter((x) => x.date === ds);
      const count = bDay.length + pDay.length;
      const bookingSum = bDay.reduce((s, x) => s + x.amount, 0);
      const codSum = pDay.filter((x) => x.type === 'COD').reduce((s, x) => s + x.amount, 0);
      monthBookings += bookingSum;
      monthCod += codSum;
      if (count > 0) activeDays += 1;
      const level = count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : 3;
      cells.push({
        day,
        dateStr: ds,
        count,
        bookingSum,
        codSum,
        level,
        isLocked: db.lockedDays.includes(ds),
      });
    }
    return { monthLabel, leadingBlanks, cells, monthBookings, monthCod, activeDays };
  }, [db.bookings, db.parcels, db.lockedDays, today]);

  const selectedDayInfo = heatmapData.cells.find((c) => c.dateStr === selectedHeatmapDay);
  const ringCircumference = 2 * Math.PI * 14;
  const ringOffset = ringCircumference - (todayStats.targetPct / 100) * ringCircumference;

  const filteredRecent = useMemo(() => {
    return todayStats.recent.filter((entry) => {
      if (txFilter === 'all') return true;
      if (txFilter === 'bookings') return entry.kind === 'Booking';
      if (txFilter === 'parcels') return entry.kind === 'Parcel';
      if (txFilter === 'cash') {
        return entry.kind === 'Booking'
          ? entry.item.pay === 'CASH'
          : entry.item.type === 'COD' && entry.item.pay === 'CASH';
      }
      if (txFilter === 'online') {
        return entry.kind === 'Booking'
          ? entry.item.pay === 'ONLINE'
          : entry.item.type === 'COD' && entry.item.pay === 'ONLINE';
      }
      return true;
    });
  }, [todayStats.recent, txFilter]);

  const handleExportSelectedDayPdf = (dateStr: string) => {
    const bDay = db.bookings.filter((x) => x.date === dateStr);
    const pDay = db.parcels.filter((x) => x.date === dateStr);
    exportLedgerPdf({
      title: `Daily Report — ${formatNiceDate(dateStr)}`,
      subtitle: `Generated ${formatNiceDate(today)}`,
      filename: `parcel-pro-daily-${dateStr}.pdf`,
      bookings: bDay,
      parcels: pDay,
    });
    onNotifySuccess(`Exported PDF for ${formatNiceDate(dateStr)}`);
  };

  return (
    <div className="space-y-6">
      {/* Symmetrical 4-column KPI strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => onNavigate('bookings')}
          className="flex min-h-[136px] min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 p-5 text-left backdrop-blur-md transition-all duration-200 hover:border-sky-300/80 hover:shadow-[0_0_24px_-6px_rgba(14,165,233,0.22)] dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-sky-500/40 dark:hover:shadow-[0_0_26px_-6px_rgba(56,189,248,0.2)]"
        >
          <div className="flex h-9 w-full items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
              Today Booking
            </span>
            <div
              className="relative flex h-9 w-9 shrink-0 items-center justify-center"
              title={`${todayStats.targetPct}% of daily target`}
            >
              <svg className="h-9 w-9 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  strokeWidth="3"
                  className="stroke-slate-200 dark:stroke-slate-800"
                />
                <motion.circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="stroke-sky-600 dark:stroke-sky-400"
                />
              </svg>
              <span className="absolute font-mono text-[10px] font-bold tabular-nums text-slate-700 dark:text-slate-200">
                {todayStats.targetPct}%
              </span>
            </div>
          </div>
          <p className="truncate font-mono text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
            {formatCurrency(todayStats.totalBooking)}
          </p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {todayStats.bookingCount} entries · Target {formatCurrency(dailyTarget)}
          </p>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => onNavigate('parcels')}
          className="flex min-h-[136px] min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 p-5 text-left backdrop-blur-md transition-all duration-200 hover:border-violet-300/80 hover:shadow-[0_0_24px_-6px_rgba(139,92,246,0.22)] dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-violet-500/40 dark:hover:shadow-[0_0_26px_-6px_rgba(167,139,250,0.2)]"
        >
          <div className="flex h-9 w-full items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
              Today COD
            </span>
            <span
              className={`inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold ${
                todayStats.codTrend.direction === 'up'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : todayStats.codTrend.direction === 'down'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {todayStats.codTrend.direction === 'up' && <ArrowUpRight className="h-3.5 w-3.5" />}
              {todayStats.codTrend.direction === 'down' && <ArrowDownRight className="h-3.5 w-3.5" />}
              {todayStats.codTrend.direction === 'neutral' && <Minus className="h-3.5 w-3.5" />}
              {todayStats.codTrend.label}
            </span>
          </div>
          <p className="truncate font-mono text-2xl font-bold tabular-nums text-violet-600 dark:text-violet-400">
            {formatCurrency(todayStats.totalCod)}
          </p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {todayStats.parcelCount} parcels logged today
          </p>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => onNavigate('bookings')}
          className="flex min-h-[136px] min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 p-5 text-left backdrop-blur-md transition-all duration-200 hover:border-amber-300/80 hover:shadow-[0_0_24px_-6px_rgba(245,158,11,0.22)] dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-amber-500/40 dark:hover:shadow-[0_0_26px_-6px_rgba(251,191,36,0.18)]"
        >
          <div className="flex h-9 w-full items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
              Cash Collected
            </span>
            <span className="shrink-0 font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
              CASH
            </span>
          </div>
          <p className="truncate font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {formatCurrency(todayStats.totalCash)}
          </p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            Bookings + COD in drawer
          </p>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => onNavigate('parcels')}
          className="flex min-h-[136px] min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 p-5 text-left backdrop-blur-md transition-all duration-200 hover:border-emerald-300/80 hover:shadow-[0_0_24px_-6px_rgba(16,185,129,0.22)] dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-emerald-500/40 dark:hover:shadow-[0_0_26px_-6px_rgba(52,211,153,0.18)]"
        >
          <div className="flex h-9 w-full items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
              Online Collected
            </span>
            <span className="shrink-0 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              ONLINE
            </span>
          </div>
          <p className="truncate font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatCurrency(todayStats.totalOnline)}
          </p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            Bank / wallet transfers today
          </p>
        </motion.button>
      </div>

      {/* Symmetrical 50/50 two-column dashboard grid */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        {/* Recent Transactions */}
        <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75 lg:h-[492px]">
          <div className="flex min-h-[72px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                Today&apos;s Transactions
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {formatNiceDate(today)}
              </p>
            </div>
            <div className="flex max-w-full flex-wrap items-center gap-2">
              <div className="w-[126px]">
                <SelectDropdown
                  compact
                  align="right"
                  ariaLabel="Filter today transactions"
                  value={txFilter}
                  onChange={setTxFilter}
                  icon={<Filter className="h-3 w-3" />}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'bookings', label: 'Bookings' },
                    { value: 'parcels', label: 'Parcels' },
                    { value: 'cash', label: 'Cash' },
                    { value: 'online', label: 'Online' },
                  ]}
                />
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => onNavigate('bookings')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-sky-300 hover:bg-sky-50/70 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-sky-600 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Booking
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => onNavigate('parcels')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-sky-300 hover:bg-sky-50/70 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-sky-600 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Parcel
              </motion.button>
            </div>
          </div>

          {filteredRecent.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {todayStats.recent.length === 0
                  ? 'No entries recorded today'
                  : 'No entries match this filter'}
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                {todayStats.recent.length === 0
                  ? 'Record your first daily booking or COD parcel to see live totals and cash split.'
                  : 'Switch the filter dropdown above to view all transactions recorded today.'}
              </p>
              {todayStats.recent.length === 0 && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onNavigate('bookings')}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_-4px_rgba(14,165,233,0.45)] transition-all duration-200 hover:bg-sky-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Log First Booking
                </motion.button>
              )}
            </div>
          ) : (
            <div className="flex-1 divide-y divide-slate-200/80 overflow-y-auto dark:divide-slate-800/80">
              <AnimatePresence initial={false}>
                {filteredRecent.map((entry) => {
                  if (entry.kind === 'Booking') {
                    const b = entry.item;
                    return (
                      <motion.div
                        key={`b-${b.id}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        onDoubleClick={() => onEditBooking(b)}
                        className="flex min-w-0 cursor-pointer items-center justify-between gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-slate-50/80 sm:px-6 dark:hover:bg-slate-800/50"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatCurrency(b.amount)}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            Booking · {b.note || 'No customer note'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-mono text-xs font-semibold ${
                              b.pay === 'CASH'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {b.pay}
                          </span>
                          <button
                            type="button"
                            onClick={() => onEditBooking(b)}
                            aria-label="Edit booking"
                            className="rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    );
                  }

                  const p = entry.item;
                  return (
                    <motion.div
                      key={`p-${p.id}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      onDoubleClick={() => onEditParcel(p)}
                      className="flex min-w-0 cursor-pointer items-center justify-between gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-slate-50/80 sm:px-6 dark:hover:bg-slate-800/50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {p.name || p.tracking || 'Parcel'}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                          Parcel · {p.type === 'COD' ? formatCurrency(p.amount) : 'Non-COD'}
                          {p.tracking ? ` · ${p.tracking}` : ''}
                          {p.cnic ? ` · ${p.cnic}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            p.type === 'NON'
                              ? 'text-slate-500 dark:text-slate-400'
                              : p.pay === 'CASH'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {p.type === 'NON' ? 'PREPAID' : p.pay}
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditParcel(p)}
                          aria-label="Edit parcel"
                          className="rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </section>

        {/* Month Activity Heatmap */}
        <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75 lg:h-[492px]">
          <div className="flex min-h-[72px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                Month Activity
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {heatmapData.monthLabel} · {heatmapData.activeDays} active days
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              <span>Less</span>
              <span className="h-2.5 w-2.5 rounded-xs bg-slate-100 dark:bg-slate-800" />
              <span className="h-2.5 w-2.5 rounded-xs bg-sky-200 dark:bg-sky-900" />
              <span className="h-2.5 w-2.5 rounded-xs bg-sky-400 dark:bg-sky-700" />
              <span className="h-2.5 w-2.5 rounded-xs bg-sky-600 dark:bg-sky-500" />
              <span>More</span>
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between overflow-y-auto p-4 sm:px-6 sm:py-5">
            <div>
              <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: heatmapData.leadingBlanks }).map((_, i) => (
                  <div key={`blank-${i}`} aria-hidden="true" className="h-9" />
                ))}
                {heatmapData.cells.map((cell) => {
                  const isSelected = cell.dateStr === selectedHeatmapDay;
                  const levelClasses =
                    cell.level === 0
                      ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      : cell.level === 1
                      ? 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200'
                      : cell.level === 2
                      ? 'bg-sky-400 text-white dark:bg-sky-700 dark:text-white'
                      : 'bg-sky-600 text-white shadow-[0_0_12px_-3px_rgba(14,165,233,0.45)] dark:bg-sky-500 dark:text-slate-950';

                  return (
                    <motion.button
                      key={cell.dateStr}
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setSelectedHeatmapDay(cell.dateStr)}
                      title={`${formatNiceDate(cell.dateStr)}: ${cell.count} records`}
                      className={`relative flex h-9 items-center justify-center rounded-md font-mono text-xs font-semibold tabular-nums transition-all duration-150 hover:brightness-95 dark:hover:brightness-110 ${levelClasses} ${
                        isSelected
                          ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900'
                          : ''
                      }`}
                    >
                      {cell.day}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {selectedDayInfo && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {formatNiceDate(selectedDayInfo.dateStr)}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {selectedDayInfo.count} entries · B: {formatCurrency(selectedDayInfo.bookingSum)} · COD:{' '}
                    {formatCurrency(selectedDayInfo.codSum)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleExportSelectedDayPdf(selectedDayInfo.dateStr)}
                    aria-label={`Export PDF for ${formatNiceDate(selectedDayInfo.dateStr)}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-600"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    PDF
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => onToggleLockDay(selectedDayInfo.dateStr)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      selectedDayInfo.isLocked
                        ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {selectedDayInfo.isLocked ? (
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
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
