import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Check, Copy, IdCard, Lock, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DraftState, ParcelRecord, ParcelType, PaymentMethod } from '../types';
import { formatCnicInput, formatCurrency, formatNiceDate, getCnicDigits } from '../utils/format';
import { DatePickerDropdown } from './DatePickerDropdown';
import { SelectDropdown } from './SelectDropdown';

type ParcelSortMode = 'newest' | 'cod' | 'non' | 'highest';

interface ParcelsViewProps {
  parcels: ParcelRecord[];
  today: string;
  lockedDays: string[];
  editingParcel: ParcelRecord | null;
  defaultPay: PaymentMethod;
  drafts: DraftState;
  onDraftChange: (patch: Partial<DraftState>) => void;
  onSave: (payload: {
    date: string;
    name: string;
    tracking: string;
    cnic: string;
    type: ParcelType;
    amount: number;
    pay: PaymentMethod;
  }) => boolean;
  onEdit: (parcel: ParcelRecord) => void;
  onCancelEdit: () => void;
  onRequestDelete: (parcel: ParcelRecord) => void;
  onCopyTracking: (tracking: string) => void;
  onNotifyError: (msg: string) => void;
}

export const ParcelsView: React.FC<ParcelsViewProps> = ({
  parcels,
  today,
  lockedDays,
  editingParcel,
  defaultPay,
  drafts,
  onDraftChange,
  onSave,
  onEdit,
  onCancelEdit,
  onRequestDelete,
  onCopyTracking,
  onNotifyError,
}) => {
  const [date, setDate] = useState(
    editingParcel ? editingParcel.date : drafts.pDate && drafts.pDate <= today ? drafts.pDate : today,
  );
  const [name, setName] = useState(editingParcel ? editingParcel.name || '' : drafts.pName);
  const [tracking, setTracking] = useState(editingParcel ? editingParcel.tracking || '' : drafts.pTrack);
  const [cnic, setCnic] = useState(editingParcel ? editingParcel.cnic || '' : drafts.pCnic);
  const [parcelType, setParcelType] = useState<ParcelType>(
    editingParcel ? editingParcel.type : drafts.pType || 'COD',
  );
  const [amount, setAmount] = useState(
    editingParcel ? (editingParcel.amount ? String(editingParcel.amount) : '') : drafts.pAmt,
  );
  const [pay, setPay] = useState<PaymentMethod>(
    editingParcel ? editingParcel.pay : drafts.pPay || defaultPay,
  );
  const [listFilter, setListFilter] = useState<'all' | 'today'>('all');
  const [sortMode, setSortMode] = useState<ParcelSortMode>('newest');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const prevEditingIdRef = useRef<string | null>(editingParcel?.id ?? null);

  // Sync only when entering/exiting edit mode or switching which parcel is edited
  useEffect(() => {
    const currentEditId = editingParcel?.id ?? null;
    if (currentEditId !== prevEditingIdRef.current) {
      prevEditingIdRef.current = currentEditId;
      if (editingParcel) {
        setDate(editingParcel.date);
        setName(editingParcel.name || '');
        setTracking(editingParcel.tracking || '');
        setCnic(editingParcel.cnic || '');
        setParcelType(editingParcel.type);
        setAmount(editingParcel.amount ? String(editingParcel.amount) : '');
        setPay(editingParcel.pay);
      } else {
        setDate(drafts.pDate && drafts.pDate <= today ? drafts.pDate : today);
        setName(drafts.pName);
        setTracking(drafts.pTrack);
        setCnic(drafts.pCnic);
        setParcelType(drafts.pType || 'COD');
        setAmount(drafts.pAmt);
        setPay(drafts.pPay || defaultPay);
      }
    }
  }, [
    editingParcel,
    today,
    defaultPay,
    drafts.pDate,
    drafts.pName,
    drafts.pTrack,
    drafts.pCnic,
    drafts.pType,
    drafts.pAmt,
    drafts.pPay,
  ]);

  // Advance clean date when midnight rolls over
  const prevTodayRef = useRef(today);
  useEffect(() => {
    if (today !== prevTodayRef.current) {
      prevTodayRef.current = today;
      if (!editingParcel && !drafts.pName && !drafts.pTrack && !drafts.pCnic && !drafts.pAmt) {
        setDate(today);
        onDraftChange({ pDate: today });
      }
    }
  }, [today, editingParcel, drafts.pName, drafts.pTrack, drafts.pCnic, drafts.pAmt, onDraftChange]);

  const handleDateChange = (nextDate: string) => {
    const resolved = nextDate > today ? today : nextDate;
    if (nextDate > today) {
      onNotifyError('Future dates are not allowed');
    }
    setDate(resolved);
    if (!editingParcel) onDraftChange({ pDate: resolved });
  };

  const handleTypeChange = (nextType: ParcelType) => {
    setParcelType(nextType);
    if (!editingParcel) onDraftChange({ pType: nextType });
  };

  const handlePayChange = (method: PaymentMethod) => {
    setPay(method);
    if (!editingParcel) onDraftChange({ pPay: method });
  };

  const handleAddQuick = (delta: number) => {
    const nextVal = String((parseFloat(amount) || 0) + delta);
    setAmount(nextVal);
    if (!editingParcel) onDraftChange({ pAmt: nextVal });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedTrack = tracking.trim();
    const cnicDigits = getCnicDigits(cnic);
    if (!trimmedName && !trimmedTrack) {
      onNotifyError('Enter receiver name or tracking number');
      return;
    }

    if (cnicDigits.length > 0 && cnicDigits.length !== 13) {
      onNotifyError('Enter a valid 13-digit CNIC (XXXXX-XXXXXXX-X)');
      return;
    }

    let codAmt = 0;
    if (parcelType === 'COD') {
      codAmt = parseFloat(amount);
      if (!codAmt || codAmt <= 0) {
        onNotifyError('Enter valid COD amount');
        return;
      }
    }

    const ok = onSave({
      date: date || today,
      name: trimmedName,
      tracking: trimmedTrack,
      cnic: cnicDigits.length === 13 ? formatCnicInput(cnicDigits) : '',
      type: parcelType,
      amount: codAmt,
      pay,
    });
    if (ok) {
      setName('');
      setTracking('');
      setCnic('');
      setAmount('');
      setDate(today);
      nameInputRef.current?.focus();
    }
  };

  const handleCopy = (id: string, text: string) => {
    onCopyTracking(text);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  const sortedParcels = useMemo(() => {
    const filtered = parcels.filter((p) => {
      if (listFilter === 'today' && p.date !== today) return false;
      if (sortMode === 'cod' && p.type !== 'COD') return false;
      if (sortMode === 'non' && p.type !== 'NON') return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sortMode === 'highest') return b.amount - a.amount || b.date.localeCompare(a.date);
      return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
    });
  }, [parcels, listFilter, sortMode, today]);

  const codSubtotal = useMemo(
    () =>
      sortedParcels
        .filter((p) => p.type === 'COD')
        .reduce((sum, item) => sum + item.amount, 0),
    [sortedParcels],
  );

  const isDateLocked = lockedDays.includes(date);

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
      {/* Form */}
      <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75 lg:h-[680px]">
        <div className="flex min-h-[72px] shrink-0 items-center justify-between border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              {editingParcel ? 'Edit Parcel' : 'Add Parcel'}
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

        <form id="parcel-form" onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto p-4 sm:p-6">
          <div className="space-y-4">
            <div>
              <label htmlFor="parcel-date" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Date
              </label>
              <DatePickerDropdown
                id="parcel-date"
                value={date}
                maxDate={today}
                lockedDays={lockedDays}
                onChange={handleDateChange}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="parcel-name" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Receiver Name
                </label>
                <input
                  ref={nameInputRef}
                  id="parcel-name"
                  type="text"
                  placeholder="Receiver name..."
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!editingParcel) onDraftChange({ pName: e.target.value });
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 outline-none transition-colors focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:focus:bg-slate-900"
                />
              </div>

              <div>
                <label htmlFor="parcel-tracking" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Tracking Number
                </label>
                <input
                  id="parcel-tracking"
                  type="text"
                  placeholder="TRK-000000"
                  value={tracking}
                  onChange={(e) => {
                    setTracking(e.target.value);
                    if (!editingParcel) onDraftChange({ pTrack: e.target.value });
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 font-mono text-base sm:text-sm text-slate-900 outline-none transition-colors focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:focus:bg-slate-900"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="parcel-cnic" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Receiver CNIC <span className="font-normal text-slate-400 dark:text-slate-500">(Optional)</span>
                </label>
                {cnic && (
                  <button
                    type="button"
                    onClick={() => {
                      setCnic('');
                      if (!editingParcel) onDraftChange({ pCnic: '' });
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 transition-colors hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Clear
                  </button>
                )}
              </div>
              <div className="relative">
                <IdCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="parcel-cnic"
                  type="text"
                  inputMode="numeric"
                  maxLength={15}
                  placeholder="XXXXX-XXXXXXX-X"
                  value={cnic}
                  onChange={(e) => {
                    const formatted = formatCnicInput(e.target.value);
                    setCnic(formatted);
                    if (!editingParcel) onDraftChange({ pCnic: formatted });
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/90 py-2.5 pl-10 pr-3.5 font-mono text-base sm:text-sm text-slate-900 outline-none transition-colors focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:focus:bg-slate-900"
                />
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Parcel Type
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-950/90">
                {(['COD', 'NON'] as const).map((t) => {
                  const active = parcelType === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleTypeChange(t)}
                      className={`relative rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="parcelTypePill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-slate-900 shadow-xs dark:bg-sky-600 dark:shadow-[0_0_14px_-3px_rgba(14,165,233,0.5)]"
                        />
                      )}
                      <span className="relative z-10">{t === 'COD' ? 'COD' : 'Non-COD'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence initial={false}>
              {parcelType === 'COD' && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="parcel-amount" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                        COD Amount (Rs)
                      </label>
                      <input
                        id="parcel-amount"
                        type="number"
                        inputMode="decimal"
                        min="1"
                        step="any"
                        placeholder="0"
                        value={amount}
                        onChange={(e) => {
                          setAmount(e.target.value);
                          if (!editingParcel) onDraftChange({ pAmt: e.target.value });
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 font-mono text-base font-bold tabular-nums text-slate-900 outline-none transition-colors focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:focus:bg-slate-900"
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
                                  layoutId="parcelPayPill"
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

                  <div className="grid grid-cols-3 gap-2">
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
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-6 space-y-2">
            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.14 }}
              className="w-full rounded-lg bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_0_20px_-4px_rgba(14,165,233,0.45)] transition-colors duration-150 hover:bg-sky-700"
            >
              {editingParcel ? 'Update Parcel' : 'Save Parcel'}
            </motion.button>
            {editingParcel && (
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
      <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75 lg:h-[680px]">
        <div className="flex min-h-[72px] shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              Parcels List
            </h2>
            <p className="truncate font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {sortedParcels.length} records · COD {formatCurrency(codSubtotal)}
            </p>
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <div className="w-[138px]">
              <SelectDropdown
                compact
                align="right"
                ariaLabel="Filter and sort parcels"
                value={sortMode}
                onChange={setSortMode}
                icon={<ArrowUpDown className="h-3 w-3" />}
                options={[
                  { value: 'newest', label: 'Newest' },
                  { value: 'cod', label: 'COD Only' },
                  { value: 'non', label: 'Non-COD' },
                  { value: 'highest', label: 'Highest COD' },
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
                        layoutId="parcelFilterPill"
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

        {sortedParcels.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No parcels yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add a COD or Non-COD parcel to track shipments.
            </p>
          </div>
        ) : (
          <div className="flex-1 divide-y divide-slate-200/80 overflow-y-auto dark:divide-slate-800/80">
            <AnimatePresence initial={false}>
              {sortedParcels.map((item) => (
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
                      <span className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {item.name || 'No Name'}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {item.date}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      {item.tracking ? (
                        <span className="inline-flex min-w-0 items-center gap-1.5 font-mono">
                          <span className="truncate max-w-[140px] sm:max-w-none">{item.tracking}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(item.id, item.tracking);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-sans font-medium text-slate-600 transition-colors hover:border-sky-500 hover:text-sky-600 dark:border-slate-700 dark:text-slate-300 dark:hover:text-sky-400"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy
                              </>
                            )}
                          </button>
                        </span>
                      ) : (
                        <span>No tracking</span>
                      )}
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                        {item.type === 'COD' ? `COD ${formatCurrency(item.amount)}` : 'Non-COD'}
                      </span>
                      {item.type === 'COD' && (
                        <>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span
                            className={`font-mono font-semibold ${
                              item.pay === 'CASH'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {item.pay}
                          </span>
                        </>
                      )}
                      {item.cnic && (
                        <>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            CNIC {item.cnic}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      aria-label="Edit parcel"
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDelete(item)}
                      aria-label="Delete parcel"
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
