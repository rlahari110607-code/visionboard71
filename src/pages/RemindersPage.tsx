import { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, Plus, Trash2, X } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useApp } from '../contexts/AppContext.tsx';
import {
  createReminder,
  deleteNotificationDoc,
  deleteReminderDoc,
  listGoals,
  listNotifications,
  listReminders,
  markNotificationRead,
  updateReminderDoc,
} from '../lib/firestoreApi.ts';
import { getFriendlyErrorMessage } from '../lib/firebase.ts';
import { AppShell } from '../components/AppShell.tsx';
import { EmptyState } from '../components/ui/Controls.tsx';
import type {
  AppNotification,
  Goal,
  NotificationChannel,
  Reminder,
  ReminderFrequency,
} from '../types/models.ts';

export function RemindersPage() {
  const { user, t, notify, refreshUnreadCount } = useApp();
  const [tab, setTab] = useState<'reminders' | 'inbox'>('reminders');
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [goalId, setGoalId] = useState('');
  const [reminderDate, setReminderDate] = useState(new Date().toISOString().slice(0, 10));
  const [reminderTime, setReminderTime] = useState('09:00');
  const [frequency, setFrequency] = useState<ReminderFrequency>('daily');
  const [channel, setChannel] = useState<NotificationChannel>('in_app');
  const [saving, setSaving] = useState(false);

  const [pushPermission, setPushPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const [r, n, g] = await Promise.all([
          listReminders(user.uid),
          listNotifications(user.uid),
          listGoals(user.uid),
        ]);
        if (!active) return;
        setReminders(r);
        setNotifications(n);
        setGoals(g);
      } catch (err) {
        notify(getFriendlyErrorMessage(err), 'error');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user, notify]);

  const handleEnablePush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      notify('Browser push alerts are not supported in this browser.', 'info');
      return;
    }
    const perm = await Notification.requestPermission();
    setPushPermission(perm);
    if (perm === 'granted') notify('Browser alerts enabled.', 'success');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSaving(true);
    try {
      const created = await createReminder(user.uid, {
        title,
        message,
        goalId,
        reminderDate,
        reminderTime,
        frequency,
        notificationType: channel,
        isActive: true,
      });
      setReminders((prev) => [created, ...prev]);
      setModalOpen(false);
      setTitle('');
      setMessage('');
      notify('Reminder scheduled.', 'success');
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (rem: Reminder) => {
    if (!user) return;
    try {
      await updateReminderDoc(user.uid, rem.id, { isActive: !rem.isActive });
      setReminders((prev) => prev.map((r) => (r.id === rem.id ? { ...r, isActive: !r.isActive } : r)));
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleDeleteReminder = async (id: string) => {
    if (!user) return;
    try {
      await deleteReminderDoc(user.uid, id);
      setReminders((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleMarkRead = async (id: string) => {
    if (!user) return;
    try {
      await markNotificationRead(user.uid, id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      await refreshUnreadCount();
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !n.isRead);
    await Promise.all(unread.map((n) => markNotificationRead(user.uid, n.id)));
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await refreshUnreadCount();
  };

  const handleDeleteNotif = async (id: string) => {
    if (!user) return;
    await deleteNotificationDoc(user.uid, id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    await refreshUnreadCount();
  };

  return (
    <AppShell
      title={t('rem.title')}
      subtitle={t('rem.subtitle')}
      actions={
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('rem.create')}</span>
        </button>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-1 p-1 bg-stone-100 dark:bg-stone-800/80 rounded-lg text-xs font-medium">
            <button
              type="button"
              onClick={() => setTab('reminders')}
              className={`px-3.5 py-1.5 rounded-md transition-colors ${
                tab === 'reminders' ? 'bg-white dark:bg-[#1C1917] shadow-xs text-stone-900 dark:text-stone-100' : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {t('rem.tabReminders')} ({reminders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('inbox')}
              className={`px-3.5 py-1.5 rounded-md transition-colors ${
                tab === 'inbox' ? 'bg-white dark:bg-[#1C1917] shadow-xs text-stone-900 dark:text-stone-100' : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {t('rem.tabInbox')} ({notifications.filter((n) => !n.isRead).length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void handleEnablePush()}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                {t('rem.enablePush')}
              </button>
            )}
            {pushPermission === 'granted' && (
              <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                {t('rem.pushEnabled')}
              </span>
            )}
            {tab === 'inbox' && notifications.some((n) => !n.isRead) && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{t('rem.markAllRead')}</span>
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="h-40 rounded-xl bg-stone-200/60 dark:bg-stone-800/60 animate-pulse" />
        ) : tab === 'reminders' ? (
          reminders.length === 0 ? (
            <EmptyState
              icon={<Bell className="w-5 h-5" />}
              title={t('rem.emptyRem')}
              description="Schedule daily check-ins, weekly reviews, or deadline alerts."
              action={
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6D28D9] text-white"
                >
                  {t('rem.create')}
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-stone-800 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917]">
              {reminders.map((rem) => (
                <div key={rem.id} className="p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {rem.title}
                    </p>
                    {rem.message && (
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">{rem.message}</p>
                    )}
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 tabular-nums">
                      {rem.reminderDate} · {rem.reminderTime} · {t(`rem.freq.${rem.frequency}`)} · {t(`rem.ch.${rem.notificationType}`)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(rem)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        rem.isActive ? 'bg-[#6D28D9]' : 'bg-stone-300 dark:bg-stone-700'
                      }`}
                      aria-label="Toggle reminder"
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          rem.isActive ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteReminder(rem.id)}
                      className="p-1.5 text-stone-400 hover:text-rose-600"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-5 h-5" />}
            title={t('rem.emptyInbox')}
            description="Completed goals, milestones, and triggered reminders appear here."
          />
        ) : (
          <div className="divide-y divide-stone-200 dark:divide-stone-800 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917]">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 ${
                  !n.isRead ? 'bg-[#F3EFFF]/45 dark:bg-[#2B2242]/30' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">{n.title}</p>
                  <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">{n.message}</p>
                  <p className="text-[11px] text-stone-400 mt-1 tabular-nums">
                    {format(parseISO(n.createdAt), 'MMM d, HH:mm')} · {n.type}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(n.id)}
                      className="p-1.5 text-stone-500 hover:text-[#6D28D9]"
                      title="Mark read"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDeleteNotif(n.id)}
                    className="p-1.5 text-stone-400 hover:text-rose-600"
                    title={t('common.delete')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="w-full max-w-md rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{t('rem.create')}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-stone-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-stone-500 mb-1">Title *</label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Morning goal review"
                className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-stone-500 mb-1">Note</label>
              <textarea
                rows={2}
                maxLength={500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-stone-500 mb-1">Date</label>
                <input
                  type="date"
                  value={reminderDate}
                  onChange={(e) => setReminderDate(e.target.value)}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">Time</label>
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-stone-500 mb-1">Frequency</label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as ReminderFrequency)}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] px-2.5 py-2 text-sm"
                >
                  <option value="daily">{t('rem.freq.daily')}</option>
                  <option value="weekly">{t('rem.freq.weekly')}</option>
                  <option value="once">{t('rem.freq.once')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">Channel</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as NotificationChannel)}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] px-2.5 py-2 text-sm"
                >
                  <option value="in_app">{t('rem.ch.in_app')}</option>
                  <option value="push">{t('rem.ch.push')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-stone-500 mb-1">Linked Goal</label>
              <select
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] px-2.5 py-2 text-sm"
              >
                <option value="">{t('common.none')}</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>{g.title}</option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-medium rounded-lg bg-[#6D28D9] text-white"
              >
                {t('common.save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
