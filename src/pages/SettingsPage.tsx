import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { LANGUAGE_OPTIONS } from '../lib/i18n.ts';
import {
  exportWorkspaceBackup,
  importWorkspaceBackup,
  resetWorkspaceData,
} from '../lib/firestoreApi.ts';
import { AppShell } from '../components/AppShell.tsx';
import { ConfirmModal } from '../components/ui/Controls.tsx';
import type { LanguageCode, ThemeMode } from '../types/models.ts';

export function SettingsPage() {
  const { user, profile, language, theme, refreshProfile, reloadWorkspaceProfile, notify, t } = useApp();
  const [fullName, setFullName] = useState(profile?.fullName ?? user.displayName ?? 'Dreamer');
  const [prefLang, setPrefLang] = useState<LanguageCode>(language);
  const [prefTheme, setPrefTheme] = useState<ThemeMode>(theme);
  const [inApp, setInApp] = useState(profile?.notificationPrefs?.inApp ?? true);
  const [push, setPush] = useState(profile?.notificationPrefs?.push ?? false);
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setPrefLang(profile.preferredLanguage);
      setPrefTheme(profile.theme);
      setInApp(profile.notificationPrefs?.inApp ?? true);
      setPush(profile.notificationPrefs?.push ?? false);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await refreshProfile({
        fullName,
        preferredLanguage: prefLang,
        theme: prefTheme,
        notificationPrefs: {
          inApp,
          push,
          email: false,
          dailyDigestTime: profile?.notificationPrefs?.dailyDigestTime ?? '09:00',
        },
      });
      notify(t('set.savedToast'), 'success');
    } catch {
      notify('Could not save preferences.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = async () => {
    try {
      const backup = await exportWorkspaceBackup(user.uid);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dreavique_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 1000);
      notify('Backup exported.', 'success');
    } catch {
      notify('Could not export backup.', 'error');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const summary = await importWorkspaceBackup(user.uid, text);
      await reloadWorkspaceProfile();
      notify(`Restored ${summary.boards} boards and ${summary.goals} goals.`, 'success');
    } catch {
      notify('Invalid backup file. Please select a DREAVIQUE JSON backup.', 'error');
    }
  };

  const handleResetWorkspace = async () => {
    try {
      await resetWorkspaceData(user.uid);
      await reloadWorkspaceProfile();
      setConfirmReset(false);
      notify('Local workspace cleared.', 'info');
    } catch {
      notify('Could not reset workspace.', 'error');
    }
  };

  return (
    <AppShell title={t('set.title')} subtitle={t('set.subtitle')}>
      <div className="max-w-2xl space-y-6">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
          <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 space-y-4">
            <h2 className="text-base font-semibold">{t('set.profile')}</h2>
            <div>
              <label className="block text-xs text-stone-500 mb-1">{t('set.fullName')}</label>
              <input
                type="text"
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 mb-1">Workspace ID</label>
              <input
                type="text"
                readOnly
                value={user.uid}
                className="w-full rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 px-3 py-2 text-xs font-mono text-stone-500"
              />
            </div>
          </section>

          <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 space-y-4">
            <h2 className="text-base font-semibold">
              {t('set.language')} & {t('set.theme')}
            </h2>
            <div>
              <label className="block text-xs text-stone-500 mb-2">{t('set.language')}</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setPrefLang(opt.code)}
                    className={`py-2.5 px-3 text-sm font-medium rounded-lg border transition-colors ${
                      prefLang === opt.code
                        ? 'border-[#6D28D9] bg-[#F3EFFF] text-[#5B21B6] dark:bg-[#2B2242] dark:text-[#DDD6FE] dark:border-[#A78BFA]'
                        : 'border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    {opt.native}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-stone-500 mb-2">{t('set.theme')}</label>
              <div className="flex gap-2">
                {(['light', 'dark'] as ThemeMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPrefTheme(mode)}
                    className={`px-5 py-2 text-sm font-medium rounded-lg border ${
                      prefTheme === mode
                        ? 'border-[#6D28D9] bg-[#F3EFFF] text-[#5B21B6] dark:bg-[#2B2242] dark:text-[#DDD6FE] dark:border-[#A78BFA]'
                        : 'border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    {mode === 'light' ? t('set.light') : t('set.dark')}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 space-y-3">
            <h2 className="text-base font-semibold">{t('set.notifications')}</h2>
            <label className="flex items-center justify-between py-2 text-sm">
              <span>In-app notifications</span>
              <input
                type="checkbox"
                checked={inApp}
                onChange={(e) => setInApp(e.target.checked)}
                className="w-4 h-4 accent-[#6D28D9]"
              />
            </label>
            <label className="flex items-center justify-between py-2 text-sm">
              <span>Browser push alerts</span>
              <input
                type="checkbox"
                checked={push}
                onChange={(e) => setPush(e.target.checked)}
                className="w-4 h-4 accent-[#6D28D9]"
              />
            </label>
          </section>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 text-sm font-medium rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white disabled:opacity-60"
          >
            {saving ? t('common.loading') : t('set.saveChanges')}
          </button>
        </form>

        {/* Data Backup & Restore */}
        <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold">Data Backup & Restore</h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Your vision boards, uploaded images, goals, reminders, and settings are saved automatically in this browser. Export a JSON backup anytime to move or safeguard your data.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void handleExportBackup()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800"
            >
              <Download className="w-4 h-4 text-[#6D28D9]" />
              <span>Export Backup (JSON)</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800"
            >
              <Upload className="w-4 h-4 text-[#6D28D9]" />
              <span>Import Backup</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Workspace</span>
            </button>
          </div>
        </section>
      </div>

      <ConfirmModal
        open={confirmReset}
        title="Reset local workspace?"
        message="This removes all boards, images, goals, reminders, and notes stored in this browser. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Reset"
        onConfirm={() => void handleResetWorkspace()}
        onCancel={() => setConfirmReset(false)}
      />
    </AppShell>
  );
}
