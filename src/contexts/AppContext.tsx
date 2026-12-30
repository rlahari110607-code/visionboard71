import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createNotification,
  fetchOrCreateProfile,
  getOrCreateWorkspaceId,
  listNotifications,
  listReminders,
  updateProfileDoc,
  updateReminderDoc,
} from '../lib/firestoreApi.ts';
import { translate } from '../lib/i18n.ts';
import type { LanguageCode, ThemeMode, UserProfile } from '../types/models.ts';

export interface WorkspaceUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}

interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: WorkspaceUser;
  profile: UserProfile | null;
  authReady: boolean;
  language: LanguageCode;
  theme: ThemeMode;
  unreadCount: number;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  setTheme: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
  refreshProfile: (patch?: Partial<UserProfile>) => Promise<void>;
  reloadWorkspaceProfile: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
  t: (key: string) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_KEY = 'dreavique_lang';
const THEME_KEY = 'dreavique_theme';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [workspaceId] = useState<string>(() => getOrCreateWorkspaceId());
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [language, setLanguageState] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'te' || saved === 'hi' || saved === 'ta') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  const reminderChecked = useRef(false);

  const user = useMemo<WorkspaceUser>(
    () => ({
      uid: workspaceId,
      displayName: profile?.fullName || 'Dreamer',
      email: '',
      photoURL: '',
    }),
    [workspaceId, profile?.fullName],
  );

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(LANG_KEY, language);
    } catch {
      // ignore storage errors
    }
  }, [language]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const items = await listNotifications(workspaceId);
      setUnreadCount(items.filter((n) => !n.isRead).length);
    } catch {
      // ignore badge errors
    }
  }, [workspaceId]);

  const processDueReminders = useCallback(async () => {
    try {
      const reminders = await listReminders(workspaceId);
      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
      const currentHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const dayOfWeek = now.getDay();

      let createdAny = false;
      for (const rem of reminders) {
        if (!rem.isActive) continue;
        let isDue = false;
        let triggerKey = '';

        if (rem.frequency === 'daily') {
          if (rem.reminderTime <= currentHM && rem.reminderDate <= todayStr) {
            isDue = true;
            triggerKey = `daily_${todayStr}`;
          }
        } else if (rem.frequency === 'weekly') {
          const remDay = new Date(`${rem.reminderDate}T00:00:00`).getDay();
          if (remDay === dayOfWeek && rem.reminderTime <= currentHM && rem.reminderDate <= todayStr) {
            isDue = true;
            triggerKey = `weekly_${todayStr}`;
          }
        } else {
          if (rem.reminderDate === todayStr && rem.reminderTime <= currentHM) {
            isDue = true;
            triggerKey = `once_${todayStr}`;
          }
        }

        if (isDue && rem.lastTriggeredKey !== triggerKey) {
          await createNotification(workspaceId, {
            title: rem.title,
            message: rem.message || 'Time for your scheduled goal check-in.',
            type: 'reminder',
            isRead: false,
            relatedId: rem.goalId || rem.id,
          });
          await updateReminderDoc(workspaceId, rem.id, {
            lastTriggeredKey: triggerKey,
            ...(rem.frequency === 'once' ? { isActive: false } : {}),
          });
          createdAny = true;

          if (
            rem.notificationType === 'push' &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(`DREAVIQUE · ${rem.title}`, {
                body: rem.message || 'Scheduled reminder check-in',
              });
            } catch {
              // ignore browser push errors in restricted contexts
            }
          }
        }
      }
      if (createdAny) {
        await refreshUnreadCount();
      }
    } catch {
      // silent background check
    }
  }, [workspaceId, refreshUnreadCount]);

  const reloadWorkspaceProfile = useCallback(async () => {
    const prof = await fetchOrCreateProfile({
      uid: workspaceId,
      email: '',
      fullName: 'Dreamer',
      avatarUrl: '',
      defaultLang: language,
      defaultTheme: theme,
    });
    setProfile(prof);
    setLanguageState(prof.preferredLanguage);
    setThemeState(prof.theme);
    await refreshUnreadCount();
  }, [workspaceId, language, theme, refreshUnreadCount]);

  useEffect(() => {
    void (async () => {
      await reloadWorkspaceProfile();
      if (!reminderChecked.current) {
        reminderChecked.current = true;
        void processDueReminders();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLanguage = useCallback(
    async (lang: LanguageCode) => {
      setLanguageState(lang);
      setProfile((prev) => (prev ? { ...prev, preferredLanguage: lang } : prev));
      try {
        await updateProfileDoc(workspaceId, { preferredLanguage: lang });
      } catch {
        // keep local preference responsive
      }
    },
    [workspaceId],
  );

  const setTheme = useCallback(
    async (mode: ThemeMode) => {
      setThemeState(mode);
      setProfile((prev) => (prev ? { ...prev, theme: mode } : prev));
      try {
        await updateProfileDoc(workspaceId, { theme: mode });
      } catch {
        // keep local toggle responsive
      }
    },
    [workspaceId],
  );

  const toggleTheme = useCallback(async () => {
    await setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const refreshProfile = useCallback(
    async (patch?: Partial<UserProfile>) => {
      if (!patch) return;
      await updateProfileDoc(workspaceId, patch);
      setProfile((prev) => (prev ? { ...prev, ...patch, updatedAt: new Date().toISOString() } : prev));
      if (patch.preferredLanguage) setLanguageState(patch.preferredLanguage);
      if (patch.theme) setThemeState(patch.theme);
    },
    [workspaceId],
  );

  const t = useCallback((key: string) => translate(language, key), [language]);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      profile,
      authReady: true,
      language,
      theme,
      unreadCount,
      setLanguage,
      setTheme,
      toggleTheme,
      refreshProfile,
      reloadWorkspaceProfile,
      refreshUnreadCount,
      notify,
      t,
    }),
    [
      user,
      profile,
      language,
      theme,
      unreadCount,
      setLanguage,
      setTheme,
      toggleTheme,
      refreshProfile,
      reloadWorkspaceProfile,
      refreshUnreadCount,
      notify,
      t,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {/* Subtle toast stack */}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none no-print">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto rounded-lg border px-4 py-2.5 text-sm font-medium shadow-md transition-all ${
              toast.tone === 'error'
                ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100'
                : toast.tone === 'success'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100'
                  : 'border-stone-200 bg-white text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
