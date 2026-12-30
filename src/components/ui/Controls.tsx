import React from 'react';
import { Globe, Moon, Sun, X } from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../../lib/i18n.ts';
import { useApp } from '../../contexts/AppContext.tsx';
import type { LanguageCode } from '../../types/models.ts';

export function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage } = useApp();
  return (
    <label className="inline-flex items-center gap-1.5 text-sm text-stone-600 dark:text-stone-300 whitespace-nowrap shrink-0">
      <Globe className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" />
      <select
        aria-label="Language"
        value={language}
        onChange={(e) => void setLanguage(e.target.value as LanguageCode)}
        className={`bg-transparent font-medium text-stone-800 dark:text-stone-100 focus:outline-none cursor-pointer ${
          compact ? 'text-xs' : 'text-sm'
        }`}
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code} className="text-stone-900 bg-white dark:text-stone-100 dark:bg-stone-900">
            {opt.native}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useApp();
  return (
    <button
      type="button"
      onClick={() => void toggleTheme()}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0"
    >
      {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  danger = true,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 mb-2">
          <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-stone-600 dark:text-stone-400 mb-6 leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-medium rounded-lg text-white transition-colors ${
              danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#6D28D9] hover:bg-[#5B21B6]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-stone-300 dark:border-stone-700 bg-white/70 dark:bg-[#1C1917]/60 p-10 text-center flex flex-col items-center">
      <div className="w-11 h-11 rounded-xl bg-[#F3EFFF] dark:bg-[#2E2547] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 mb-1.5">{title}</h3>
      <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md mb-5 leading-relaxed">{description}</p>
      {action}
    </div>
  );
}
