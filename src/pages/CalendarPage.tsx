import { useEffect, useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { listGoals, listReminders } from '../lib/firestoreApi.ts';
import { getFriendlyErrorMessage } from '../lib/firebase.ts';
import { AppShell } from '../components/AppShell.tsx';
import type { Goal, Reminder } from '../types/models.ts';

interface CalendarEvent {
  id: string;
  date: string;
  title: string;
  kind: 'deadline' | 'milestone' | 'reminder' | 'completed';
  detail: string;
}

export function CalendarPage() {
  const { user, t, notify } = useApp();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [cursorDate, setCursorDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const [g, r] = await Promise.all([listGoals(user.uid), listReminders(user.uid)]);
        if (!active) return;
        setGoals(g);
        setReminders(r);
      } catch (err) {
        notify(getFriendlyErrorMessage(err), 'error');
      }
    })();
    return () => {
      active = false;
    };
  }, [user, notify]);

  const events = useMemo<CalendarEvent[]>(() => {
    const out: CalendarEvent[] = [];
    goals.forEach((g) => {
      if (g.deadline) {
        out.push({
          id: `g_${g.id}`,
          date: g.deadline,
          title: g.title,
          kind: g.status === 'completed' ? 'completed' : 'deadline',
          detail: g.description || `${t(`cat.${g.category}`)} · ${g.progress}%`,
        });
      }
      g.milestones?.forEach((m) => {
        if (m.deadline) {
          out.push({
            id: `m_${m.id}`,
            date: m.deadline,
            title: m.title,
            kind: m.isCompleted ? 'completed' : 'milestone',
            detail: `Milestone for ${g.title}`,
          });
        }
      });
    });
    reminders.forEach((r) => {
      if (r.isActive && r.reminderDate) {
        out.push({
          id: `r_${r.id}`,
          date: r.reminderDate,
          title: `${r.reminderTime} · ${r.title}`,
          kind: 'reminder',
          detail: r.message || `${t(`rem.freq.${r.frequency}`)} reminder`,
        });
      }
    });
    return out;
  }, [goals, reminders, t]);

  const days = useMemo(() => {
    if (viewMode === 'week') {
      const start = startOfWeek(cursorDate);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const start = startOfWeek(startOfMonth(cursorDate));
    const end = endOfWeek(endOfMonth(cursorDate));
    const list: Date[] = [];
    let d = start;
    while (d <= end) {
      list.push(d);
      d = addDays(d, 1);
    }
    return list;
  }, [cursorDate, viewMode]);

  const eventStyle = (kind: CalendarEvent['kind']) => {
    switch (kind) {
      case 'completed':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-900';
      case 'milestone':
        return 'bg-[#F3EFFF] text-[#5B21B6] border-[#DDD6FE] dark:bg-[#2B2242] dark:text-[#DDD6FE] dark:border-[#4C3B75]';
      case 'reminder':
        return 'bg-[#FFF2E8] text-[#9A3412] border-[#FED7AA] dark:bg-[#2E2119] dark:text-[#FFCBA4] dark:border-[#6B4326]';
      default:
        return 'bg-stone-100 text-stone-800 border-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-700';
    }
  };

  return (
    <AppShell
      title={t('cal.title')}
      subtitle={t('cal.subtitle')}
      actions={
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-stone-200 dark:border-stone-700 overflow-hidden text-xs font-medium">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 ${viewMode === 'month' ? 'bg-[#6D28D9] text-white' : 'bg-white dark:bg-[#1C1917]'}`}
            >
              {t('cal.month')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 ${viewMode === 'week' ? 'bg-[#6D28D9] text-white' : 'bg-white dark:bg-[#1C1917]'}`}
            >
              {t('cal.week')}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCursorDate(new Date())}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            {t('cal.today')}
          </button>
        </div>
      }
    >
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCursorDate(viewMode === 'month' ? subMonths(cursorDate, 1) : addDays(cursorDate, -7))}
              className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base font-semibold min-w-[160px] text-center">
              {format(cursorDate, 'MMMM yyyy')}
            </h2>
            <button
              type="button"
              onClick={() => setCursorDate(viewMode === 'month' ? addMonths(cursorDate, 1) : addDays(cursorDate, 7))}
              className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-stone-500 dark:text-stone-400">
            <span>{t('cal.legendDeadline')}</span>
            <span className="text-[#6D28D9] dark:text-[#C4B5FD]">{t('cal.legendMilestone')}</span>
            <span className="text-[#B45309] dark:text-[#FFCBA4]">{t('cal.legendReminder')}</span>
            <span className="text-emerald-700 dark:text-emerald-400">{t('cal.legendCompleted')}</span>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-500 dark:text-stone-400">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="px-2 py-2.5 text-center">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-stone-100 dark:divide-stone-800/80">
          {days.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const dayEvents = events.filter((ev) => ev.date === key);
            const isToday = isSameDay(day, new Date());
            const inMonth = viewMode === 'week' || isSameMonth(day, cursorDate);
            return (
              <div
                key={key}
                className={`min-h-[104px] sm:min-h-[116px] p-2 ${
                  inMonth ? '' : 'bg-stone-50/70 dark:bg-stone-900/40 text-stone-400'
                }`}
              >
                <div className="mb-1.5">
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 text-xs tabular-nums rounded-full ${
                      isToday
                        ? 'bg-[#6D28D9] text-white font-semibold'
                        : 'text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {format(day, 'd')}
                  </span>
                </div>
                <div className="space-y-1">
                  {dayEvents.slice(0, 3).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedEvent(ev)}
                      className={`w-full text-left truncate text-[11px] font-medium px-1.5 py-0.5 rounded border ${eventStyle(ev.kind)}`}
                    >
                      {ev.title}
                    </button>
                  ))}
                  {dayEvents.length > 3 && (
                    <p className="text-[11px] text-stone-400 pl-1 tabular-nums">+{dayEvents.length - 3} more</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <p className="text-xs text-stone-500 capitalize mb-1">
                  {selectedEvent.kind} · {selectedEvent.date}
                </p>
                <h3 className="text-base font-semibold">{selectedEvent.title}</h3>
              </div>
              <button type="button" onClick={() => setSelectedEvent(null)} className="text-stone-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-2 leading-relaxed">
              {selectedEvent.detail}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-[#6D28D9] text-white"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
