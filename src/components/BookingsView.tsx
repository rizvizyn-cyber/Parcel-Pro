import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Lock, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BookingRecord, DraftState, PaymentMethod } from '../types';
import { formatCurrency, formatNiceDate } from '../utils/format';
import { DatePickerDropdown } from './DatePickerDropdown';
import { SelectDropdown } from './SelectDropdown';

type BookingSort = 'newest' | 'highest' | 'lowest';

interface BookingsViewProps {
  bookings: BookingRecord[];
  today: string;
  lockedDays: string[];
  editingBooking: BookingRecord | null;
  defaultPay: PaymentMethod;
  drafts: DraftState;
  onDraftChange: (patch: Partial<DraftState>) => void;
  onSave: (payload: { date: string; amount: number; note: string; pay: PaymentMethod }) => boolean;
  onEdit: (booking: BookingRecord) => void;
  onCancelEdit: () => void;
  onRequestDelete: (booking: BookingRecord) => void;
  onNotifyError: (msg: string) => void;
}

export const BookingsView: React.FC<BookingsViewProps> = ({
  bookings,
  today,
  lockedDays,
  editingBooking,
  defaultPay,
  drafts,
  onDraftChange,
  onSave,
  onEdit,
  onCancelEdit,
  onRequestDelete,
  onNotifyError,
}) => {
  const [date, setDate] = useState(
    editingBooking ? editingBooking.date : drafts.bDate && drafts.bDate <= today ? drafts.bDate : today,
  );
  const [amount, setAmount] = useState(editingBooking ? String(editingBooking.amount) : drafts.bAmt);
  const [note, setNote] = useState(editingBooking ? editingBooking.note || '' : drafts.bNote);
  const [pay, setPay] = useState<PaymentMethod>(
    editingBooking ? editingBooking.pay : drafts.bPay || defaultPay,
  );
  const [listFilter, setListFilter] = useState<'all' | 'today'>('all');
  const [sortBy, setSortBy] = useState<BookingSort>('newest');
  const amtInputRef = useRef<HTMLInputElement>(null);
  const prevEditingIdRef = useRef<string | null>(editingBooking?.id ?? null);

  // Sync only when entering/exiting edit mode or switching which record is edited
  useEffect(() => {
    const currentEditId = editingBooking?.id ?? null;
    if (currentEditId !== prevEditingIdRef.current) {
      prevEditingIdRef.current = currentEditId;
      if (editingBooking) {
        setDate(editingBooking.date);
        setAmount(String(editingBooking.amount));
        setNote(editingBooking.note || '');
        setPay(editingBooking.pay);
      } else {
        setDate(drafts.bDate && drafts.bDate <= today ? drafts.bDate : today);
        setAmount(drafts.bAmt);
        setNote(drafts.bNote);
        setPay(drafts.bPay || defaultPay);
      }
    }
  }, [editingBooking, today, defaultPay, drafts.bDate, drafts.bAmt, drafts.bNote, drafts.bPay]);

  // If midnight rolls over and user isn't editing or holding an explicit past draft date, advance date to today
  const prevTodayRef = useRef(today);
  useEffect(() => {
    if (today !== prevTodayRef.current) {
      prevTodayRef.current = today;
      if (!editingBooking && !drafts.bAmt && !drafts.bNote) {
        setDate(today);
        onDraftChange({ bDate: today });
      }
    }
  }, [today, editingBooking, drafts.bAmt, drafts.bNote, onDraftChange]);

  const handleDateChange = (nextDate: string) => {
    const resolved = nextDate > today ? today : nextDate;
    if (nextDate > today) {
      onNotifyError('Future dates are not allowed');
    }
    setDate(resolved);
    if (!editingBooking) onDraftChange({ bDate: resolved });
  };

  const handlePayChange = (method: PaymentMethod) => {
    setPay(method);
    if (!editingBooking) onDraftChange({ bPay: method });
  };

  const handleAddQuick = (delta: number) => {
    const nextVal = String((parseFloat(amount) || 0) + delta);
    setAmount(nextVal);
    if (!editingBooking) onDraftChange({ bAmt: nextVal });
    amtInputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = parseFloat(amount);
    if (!numericAmt || numericAmt <= 0) {
      onNotifyError('Enter a valid amount');
      return;
    }
    const ok = onSave({
      date: date || today,
      amount: numericAmt,
      note: note.trim(),
      pay,
    });
    if (ok) {
      setAmount('');
      setNote('');
      setDate(today);
      amtInputRef.current?.focus();
    }
  };

  const sortedBookings = useMemo(() => {
    const filtered = bookings.filter((b) => (listFilter === 'today' ? b.date === today : true));
    return [...filtered].sort((a, b) => {
      if (sortBy === 'highest') return b.amount - a.amount || b.date.localeCompare(a.date);
      if (sortBy === 'lowest') return a.amount - b.amount || b.date.localeCompare(a.date);
      return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
    });
  }, [bookings, listFilter, sortBy, today]);

  const filteredSubtotal = useMemo(
    () => sortedBookings.reduce((sum, item) => sum + item.amount, 0),
    [sortedBookings],
  );

  const isDateLocked = lockedDays.includes(date);

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
      {/* Form */}
      <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75 lg:h-[610px]">
        <div className="flex min-h-[72px] shrink-0 items-center justify-between border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              {editingBooking ? 'Edit Booking' : 'Add Booking'}
            </h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {formatNiceDate(date)}
            </p>
          </div>
          {isDateLocked && (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Lock className="h-3.5 w-3.5" />
              Day Locked
            </span>
          )}
        </div>

        <form id="booking-form" onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto p-4 sm:p-6">
          <div className="space-y-4">
            <div>
              <label htmlFor="booking-date" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Date
              </label>
              <DatePickerDropdown
                id="booking-date"
                value={date}
                maxDate={today}
                lockedDays={lockedDays}
                onChange={handleDateChange}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="booking-amount" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Amount (Rs)
                </label>
                {amount && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmount('');
                      if (!editingBooking) onDraftChange({ bAmt: '' });
                      amtInputRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 transition-colors hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>
              <input
                ref={amtInputRef}
                id="booking-amount"
                type="number"
                inputMode="decimal"
                min="1"
                step="any"
                placeholder="0"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (!editingBooking) onDraftChange({ bAmt: e.target.value });
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 font-mono text-base font-bold tabular-nums text-slate-900 outline-none transition-colors focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              <div className="mt-2 grid grid-cols-3 gap-2">
                {[100, 500, 1000].map((val) => (
                  <motion.button
                    key={val}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleAddQuick(val)}
                    className="rounded-lg border border-slate-200 bg-slate-50/90 py-2 font-mono text-xs font-semibold text-slate-700 transition-colors duration-150 hover:border-sky-500 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:bg-sky-950/60 dark:hover:text-sky-300"
                  >
                    +{val}
                  </motion.button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="booking-note" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Customer Name / Note
              </label>
              <input
                id="booking-note"
                type="text"
                placeholder="Customer name or note..."
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  if (!editingBooking) onDraftChange({ bNote: e.target.value });
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 outline-none transition-colors focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Payment Method
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-950/90">
                {(['CASH', 'ONLINE'] as const).map((method) => {
                  const active = pay === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => handlePayChange(method)}
                      className={`relative rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="bookingPayPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-sky-600 shadow-[0_0_14px_-3px_rgba(14,165,233,0.5)]"
                        />
                      )}
                      <span className="relative z-10">{method === 'CASH' ? 'Cash' : 'Online'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.14 }}
              className="w-full rounded-lg bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_0_20px_-4px_rgba(14,165,233,0.45)] transition-colors duration-150 hover:bg-sky-700"
            >
              {editingBooking ? 'Update Booking' : 'Save Booking'}
            </motion.button>
            {editingBooking && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={onCancelEdit}
                className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel Edit
              </motion.button>
            )}
          </div>
        </form>
      </section>

      {/* List */}
      <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75 lg:h-[610px]">
        <div className="flex min-h-[72px] shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              Bookings List
            </h2>
            <p className="truncate font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {sortedBookings.length} records · {formatCurrency(filteredSubtotal)}
            </p>
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <div className="w-[130px]">
              <SelectDropdown
                compact
                align="right"
                ariaLabel="Sort bookings"
                value={sortBy}
                onChange={setSortBy}
                icon={<ArrowUpDown className="h-3 w-3" />}
                options={[
                  { value: 'newest', label: 'Newest' },
                  { value: 'highest', label: 'Highest Rs' },
                  { value: 'lowest', label: 'Lowest Rs' },
                ]}
              />
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100/90 p-1 dark:bg-slate-800/90">
              {([
                { id: 'all', label: 'All' },
                { id: 'today', label: 'Today' },
              ] as const).map((tab) => {
                const active = listFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setListFilter(tab.id)}
                    className={`relative rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'text-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="bookingFilterPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-slate-900"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {sortedBookings.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No bookings yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Use the booking form to record a new transaction.
            </p>
          </div>
        ) : (
          <div className="flex-1 divide-y divide-slate-200/80 overflow-y-auto dark:divide-slate-800/80">
            <AnimatePresence initial={false}>
              {sortedBookings.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  onDoubleClick={() => onEdit(item)}
                  className="flex min-w-0 cursor-pointer items-center justify-between gap-3 px-4 py-4 transition-colors duration-150 hover:bg-slate-50/80 sm:px-6 dark:hover:bg-slate-800/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(item.amount)}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span
                        className={`font-mono text-xs font-semibold ${
                          item.pay === 'CASH'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {item.pay}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {item.date}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-400">
                      {item.note || 'No note'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      aria-label="Edit booking"
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDelete(item)}
                      aria-label="Delete booking"
                      className="rounded-lg border border-slate-200 p-2 text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:border-rose-900 dark:hover:bg-rose-950/60"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>
    </div>
  );
};
