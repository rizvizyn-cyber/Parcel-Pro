import React, { useMemo, useState } from 'react';
import { Search, X, Pencil, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BookingRecord, ParcelProDB, ParcelRecord } from '../types';
import { formatCurrency } from '../utils/format';

interface SearchViewProps {
  db: ParcelProDB;
  onEditBooking: (booking: BookingRecord) => void;
  onEditParcel: (parcel: ParcelRecord) => void;
  onDeleteBooking: (booking: BookingRecord) => void;
  onDeleteParcel: (parcel: ParcelRecord) => void;
}

type SearchFilter = 'all' | 'bookings' | 'parcels' | 'cash' | 'online' | 'cod';

export const SearchView: React.FC<SearchViewProps> = ({
  db,
  onEditBooking,
  onEditParcel,
  onDeleteBooking,
  onDeleteParcel,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    const matchedBookings = db.bookings
      .filter((b) => {
        if (filter === 'parcels' || filter === 'cod') return false;
        if (filter === 'cash' && b.pay !== 'CASH') return false;
        if (filter === 'online' && b.pay !== 'ONLINE') return false;
        if (!q) return true;
        return (
          (b.note || '').toLowerCase().includes(q) ||
          String(b.amount).includes(q) ||
          b.date.includes(q)
        );
      })
      .map((item) => ({ kind: 'booking' as const, item }));

    const matchedParcels = db.parcels
      .filter((p) => {
        if (filter === 'bookings') return false;
        if (filter === 'cod' && p.type !== 'COD') return false;
        if (filter === 'cash' && (p.type !== 'COD' || p.pay !== 'CASH')) return false;
        if (filter === 'online' && (p.type !== 'COD' || p.pay !== 'ONLINE')) return false;
        if (!q) return true;
        const qDigits = q.replace(/-/g, '');
        const cnicNormalized = (p.cnic || '').toLowerCase();
        const cnicDigits = cnicNormalized.replace(/-/g, '');
        return (
          (p.name || '').toLowerCase().includes(q) ||
          (p.tracking || '').toLowerCase().includes(q) ||
          cnicNormalized.includes(q) ||
          (qDigits.length > 0 && cnicDigits.includes(qDigits)) ||
          String(p.amount).includes(q) ||
          p.date.includes(q)
        );
      })
      .map((item) => ({ kind: 'parcel' as const, item }));

    return [...matchedBookings, ...matchedParcels].sort(
      (a, b) => b.item.date.localeCompare(a.item.date) || b.item.id.localeCompare(a.item.id),
    );
  }, [db.bookings, db.parcels, query, filter]);

  const filterTabs: { id: SearchFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'parcels', label: 'Parcels' },
    { id: 'cod', label: 'COD' },
    { id: 'cash', label: 'Cash' },
    { id: 'online', label: 'Online' },
  ];

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75">
      <div className="space-y-4 border-b border-slate-200/80 p-4 sm:p-6 dark:border-slate-800/80">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              Search Database
            </h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Filter by receiver name, tracking ID, customer note, amount, or date
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {results.length} matches
          </span>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, tracking ID, CNIC, note, or YYYY-MM-DD..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/90 py-2.5 pl-10 pr-10 text-base sm:text-sm text-slate-900 outline-none transition-colors focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:focus:bg-slate-900"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg bg-slate-100/90 p-1 dark:bg-slate-800/90">
            {filterTabs.map((t) => {
              const active = filter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilter(t.id)}
                  className={`relative rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="searchFilterPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-slate-900"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {results.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No matching records found
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try clearing the filter or searching with another tracking ID or name.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80 lg:max-h-[540px] lg:overflow-y-auto">
          <AnimatePresence initial={false}>
            {results.map((entry) => {
              if (entry.kind === 'booking') {
                const b = entry.item;
                return (
                  <motion.div
                    key={`sb-${b.id}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    onDoubleClick={() => onEditBooking(b)}
                    className="flex min-w-0 cursor-pointer items-center justify-between gap-3 px-4 py-4 transition-colors duration-150 hover:bg-slate-50/80 sm:px-6 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          Booking: {formatCurrency(b.amount)}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {b.date}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span
                          className={`font-mono text-xs font-semibold ${
                            b.pay === 'CASH'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {b.pay}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                        {b.note || 'No note'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditBooking(b)}
                        aria-label="Edit booking"
                        className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBooking(b)}
                        aria-label="Delete booking"
                        className="rounded-lg border border-slate-200 p-2 text-rose-600 transition-colors hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                );
              }

              const p = entry.item;
              return (
                <motion.div
                  key={`sp-${p.id}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  onDoubleClick={() => onEditParcel(p)}
                  className="flex min-w-0 cursor-pointer items-center justify-between gap-3 px-4 py-4 transition-colors duration-150 hover:bg-slate-50/80 sm:px-6 dark:hover:bg-slate-800/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {p.name || 'No Name'}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {p.date}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {p.type === 'COD' ? `COD ${formatCurrency(p.amount)}` : 'Non-COD'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                      {p.tracking || 'No tracking'}
                      {p.cnic ? ` · CNIC ${p.cnic}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditParcel(p)}
                      aria-label="Edit parcel"
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteParcel(p)}
                      aria-label="Delete parcel"
                      className="rounded-lg border border-slate-200 p-2 text-rose-600 transition-colors hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/60"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
};
