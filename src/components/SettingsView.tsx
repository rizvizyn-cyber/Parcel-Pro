import React, { useEffect, useState } from 'react';
import { FileDown, Printer, Sparkles, Target, Trash2 } from 'lucide-react';
import { AutomationSettings, ParcelProDB } from '../types';
import { formatNiceDate } from '../utils/format';
import { exportLedgerPdf } from '../utils/pdfExport';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  db: ParcelProDB;
  today: string;
  dailyTarget: number;
  automation: AutomationSettings;
  onUpdateTarget: (nextTarget: number) => void;
  onUpdateAutomation: (patch: Partial<AutomationSettings>) => void;
  onRequestDeleteAll: () => void;
  onNotifySuccess: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  db,
  today,
  dailyTarget,
  automation,
  onUpdateTarget,
  onUpdateAutomation,
  onRequestDeleteAll,
  onNotifySuccess,
}) => {
  const [targetInput, setTargetInput] = useState(String(dailyTarget));

  useEffect(() => {
    setTargetInput(String(dailyTarget));
  }, [dailyTarget]);

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(targetInput);
    if (!num || num <= 0) return;
    onUpdateTarget(num);
    onNotifySuccess('Daily booking target updated');
  };

  const handleExportAllPdf = () => {
    exportLedgerPdf({
      title: 'Complete Ledger Export',
      subtitle: `Generated ${formatNiceDate(today)}`,
      filename: `parcel-pro-ledger-${today}.pdf`,
      bookings: db.bookings,
      parcels: db.parcels,
    });
    onNotifySuccess('Full PDF ledger exported');
  };

  const handleExportTodayPdf = () => {
    const bToday = db.bookings.filter((b) => b.date === today);
    const pToday = db.parcels.filter((p) => p.date === today);
    exportLedgerPdf({
      title: `Daily Report — ${formatNiceDate(today)}`,
      subtitle: `Generated ${formatNiceDate(today)}`,
      filename: `parcel-pro-daily-${today}.pdf`,
      bookings: bToday,
      parcels: pToday,
    });
    onNotifySuccess('Today PDF report exported');
  };

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
      {/* Daily Target */}
      <section className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75">
        <div className="flex min-h-[72px] items-center justify-between border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
          <div className="flex min-w-0 items-center gap-2.5">
            <Target className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                Daily Booking Target
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Dashboard progress ring goal
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
          <div>
            <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Set your daily booking goal in Rupees. The dashboard target ring updates automatically against today&apos;s bookings.
            </p>
            <form onSubmit={handleSaveTarget} className="flex flex-wrap items-center gap-3">
              <input
                type="number"
                min="100"
                step="100"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 font-mono text-base sm:text-sm font-bold tabular-nums text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100"
              />
              <button
                type="submit"
                className="rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_18px_-4px_rgba(14,165,233,0.45)] transition-all hover:bg-sky-700 whitespace-nowrap"
              >
                Save Target
              </button>
            </form>
          </div>

          <div className="mt-auto grid grid-cols-3 gap-3 border-t border-slate-200/80 pt-5 dark:border-slate-800/80">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Bookings</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {db.bookings.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Parcels</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {db.parcels.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Locked Days</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {db.lockedDays.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PDF Export Center */}
      <section className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75">
        <div className="flex min-h-[72px] items-center justify-between border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              Export Reports as PDF
            </h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Download formatted ledger summaries for sharing or records
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-5 p-4 sm:p-6">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Generate clean PDF statements containing income totals, Cash vs Online breakdowns, and itemized booking and parcel tables.
          </p>

          <div className="mt-auto space-y-3">
            <button
              type="button"
              onClick={handleExportAllPdf}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_0_20px_-4px_rgba(14,165,233,0.45)] transition-all hover:bg-sky-700"
            >
              <FileDown className="h-4 w-4" />
              Export Complete Ledger (.pdf)
            </button>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleExportTodayPdf}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50/90 px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <FileDown className="h-4 w-4" />
                Today&apos;s PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50/90 px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Printer className="h-4 w-4" />
                Print View
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Regular PDF & Save Automation */}
      <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/75 lg:col-span-2">
        <div className="flex min-h-[72px] items-center justify-between border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
          <div className="flex min-w-0 items-center gap-2.5">
            <Sparkles className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                Automation &amp; Durable Storage
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Automatic PDF generation after locking a day and persistent offline saving
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200/80 dark:divide-slate-800/80 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          <div className="flex items-center justify-between gap-4 p-4 sm:p-6">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Auto-Generate PDF on Lock Day
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Immediately creates and downloads a PDF statement whenever you lock a day.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={automation.autoPdfOnLock}
              onClick={() => onUpdateAutomation({ autoPdfOnLock: !automation.autoPdfOnLock })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${
                automation.autoPdfOnLock ? 'bg-sky-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                  automation.autoPdfOnLock ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 p-4 sm:p-6">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Auto-Lock &amp; PDF Past Days Regularly
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                At midnight or when reopening the site, automatically locks unlocked past days and exports their PDF.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={automation.autoLockPastDays}
              onClick={() =>
                onUpdateAutomation({ autoLockPastDays: !automation.autoLockPastDays })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${
                automation.autoLockPastDays ? 'bg-sky-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                  automation.autoLockPastDays ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800/80">
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Install App (Offline PWA)
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Add Parcel Pro to your phone or desktop home screen to launch and log entries offline.
            </p>
          </div>
          <div className="shrink-0">
            <PWAInstallButton showStatusHint />
          </div>
        </div>
      </section>

      {/* Danger Zone — spans full width symmetrically */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-200/90 bg-white/85 p-4 backdrop-blur-md sm:p-6 dark:border-rose-900/60 dark:bg-slate-900/75 lg:col-span-2">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-rose-600 dark:text-rose-400">
            Reset Database
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Permanently clear all bookings, parcels, and locked days from this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={onRequestDeleteAll}
          className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_18px_-4px_rgba(225,29,72,0.45)] transition-all hover:bg-rose-700 whitespace-nowrap shrink-0"
        >
          <Trash2 className="h-4 w-4" />
          Delete All Records
        </button>
      </section>
    </div>
  );
};
