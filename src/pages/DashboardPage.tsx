import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, differenceInCalendarDays, parseISO } from 'date-fns';
import { ArrowRight, Bell, Calendar, Palette, Plus, Target } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import {
  listActivities,
  listBoards,
  listGoals,
  listReminders,
} from '../lib/firestoreApi.ts';
import { getFriendlyErrorMessage } from '../lib/firebase.ts';
import { DAILY_QUOTES } from '../data/templates.ts';
import { AppShell } from '../components/AppShell.tsx';
import { CANVAS_HEIGHT, CANVAS_WIDTH, BoardElementView, getTextureClass } from '../components/BoardCanvasRenderer.tsx';
import { EmptyState } from '../components/ui/Controls.tsx';
import type { ActivityItem, Goal, Reminder, VisionBoard } from '../types/models.ts';

function isGoalOverdue(goal: Goal): boolean {
  if (goal.status === 'completed' || !goal.deadline) return false;
  return differenceInCalendarDays(parseISO(goal.deadline), new Date()) < 0;
}

export function DashboardPage() {
  const { user, profile, t, notify } = useApp();
  const navigate = useNavigate();
  const [boards, setBoards] = useState<VisionBoard[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const [bRes, gRes, rRes, aRes] = await Promise.allSettled([
          listBoards(user.uid),
          listGoals(user.uid),
          listReminders(user.uid),
          listActivities(user.uid),
        ]);
        if (!active) return;
        let firstError: unknown = null;
        if (bRes.status === 'fulfilled') setBoards(bRes.value);
        else firstError = firstError ?? bRes.reason;
        if (gRes.status === 'fulfilled') setGoals(gRes.value);
        else firstError = firstError ?? gRes.reason;
        if (rRes.status === 'fulfilled') setReminders(rRes.value);
        else firstError = firstError ?? rRes.reason;
        if (aRes.status === 'fulfilled') setActivities(aRes.value);
        else firstError = firstError ?? aRes.reason;

        if (firstError) {
          const msg = getFriendlyErrorMessage(firstError, 'Could not load some dashboard data.');
          setLoadError(msg);
          notify(msg, 'error');
        }
      } catch (err) {
        if (!active) return;
        const msg = getFriendlyErrorMessage(err, 'Could not load your dashboard right now.');
        setLoadError(msg);
        notify(msg, 'error');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user, notify, reloadKey]);

  const quote = useMemo(() => {
    const dayIndex = new Date().getDate() % DAILY_QUOTES.length;
    return DAILY_QUOTES[dayIndex];
  }, []);

  const stats = useMemo(() => {
    const total = goals.length;
    const completed = goals.filter((g) => g.status === 'completed').length;
    const overdue = goals.filter(isGoalOverdue).length;
    const activeCount = goals.filter((g) => g.status === 'in_progress' && !isGoalOverdue(g)).length;
    const overall =
      total === 0 ? 0 : Math.round(goals.reduce((sum, g) => sum + (g.progress || 0), 0) / total);
    return { total, completed, overdue, activeCount, overall };
  }, [goals]);

  const upcomingDeadlines = useMemo(() => {
    return goals
      .filter((g) => g.status !== 'completed' && g.deadline)
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 5);
  }, [goals]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayReminders = useMemo(() => {
    return reminders
      .filter((r) => r.isActive && (r.frequency === 'daily' || r.reminderDate === todayStr))
      .slice(0, 4);
  }, [reminders, todayStr]);

  const featuredBoard = boards[0];
  const displayName = (profile?.fullName || user?.displayName || 'Dreamer').split(' ')[0];

  return (
    <AppShell
      title={`${t('dash.welcome')}, ${displayName}`}
      subtitle={format(new Date(), 'EEEE, MMMM d, yyyy')}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/templates')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>{t('dash.newBoard')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/goals?new=1')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('dash.quickAddGoal')}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {loadError && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex items-center justify-between gap-3 text-sm text-rose-800 dark:text-rose-200">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-stone-900 border border-rose-200 dark:border-rose-800 text-xs font-medium hover:bg-rose-100/60 dark:hover:bg-rose-900/40 shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Daily Quote Strip */}
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-[#FFF9F0] dark:bg-[#1C1917] px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] mb-1">
              {t('dash.dailyQuote')}
            </p>
            <p className="font-serif text-lg sm:text-xl text-stone-900 dark:text-stone-100 leading-snug">
              “{quote.text}”
            </p>
          </div>
          <Link
            to="/motivation"
            className="text-xs font-medium text-stone-700 dark:text-stone-300 hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] whitespace-nowrap shrink-0"
          >
            {t('nav.motivation')} →
          </Link>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: t('dash.totalGoals'), value: stats.total, tone: 'text-stone-900 dark:text-stone-100' },
            { label: t('dash.completedGoals'), value: stats.completed, tone: 'text-emerald-700 dark:text-emerald-400' },
            { label: t('dash.activeGoals'), value: stats.activeCount, tone: 'text-[#6D28D9] dark:text-[#C4B5FD]' },
            { label: t('dash.overdueGoals'), value: stats.overdue, tone: stats.overdue > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-stone-900 dark:text-stone-100' },
            { label: t('dash.overallProgress'), value: `${stats.overall}%`, tone: 'text-stone-900 dark:text-stone-100' },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-5"
            >
              <p className="text-xs text-stone-500 dark:text-stone-400 mb-1.5">{kpi.label}</p>
              <p className={`text-2xl font-semibold tabular-nums ${kpi.tone}`}>
                {loading ? '—' : kpi.value}
              </p>
            </div>
          ))}
        </div>

        {/* Main Asymmetric Grid */}
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Vision Board Preview */}
          <div className="lg:col-span-7 space-y-6">
            <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                  {featuredBoard ? featuredBoard.title : t('dash.boardPreview')}
                </h2>
                {featuredBoard ? (
                  <Link
                    to={`/studio/${featuredBoard.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline whitespace-nowrap"
                  >
                    <span>{t('dash.openStudio')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <Link
                    to="/templates"
                    className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline whitespace-nowrap"
                  >
                    {t('boards.browseTemplates')}
                  </Link>
                )}
              </div>

              {loading ? (
                <div className="h-64 rounded-lg bg-stone-100 dark:bg-stone-800 animate-pulse" />
              ) : featuredBoard ? (
                <Link
                  to={`/studio/${featuredBoard.id}`}
                  className="block rounded-lg overflow-hidden border border-stone-200 dark:border-stone-800 hover:border-[#A78BFA] transition-colors"
                >
                  <div className="relative w-full aspect-[960/580] overflow-hidden bg-[#FFF9F0]">
                    <div
                      className={`origin-top-left ${getTextureClass(featuredBoard.texture, featuredBoard.background)}`}
                      style={{
                        width: CANVAS_WIDTH,
                        height: CANVAS_HEIGHT,
                        background: featuredBoard.background,
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        transform: 'scale(var(--preview-scale, 0.5))',
                      }}
                      ref={(node) => {
                        if (!node || !node.parentElement) return;
                        const update = () => {
                          if (!node.parentElement) return;
                          const w = node.parentElement.clientWidth;
                          node.style.setProperty('--preview-scale', String(w / CANVAS_WIDTH));
                        };
                        update();
                        window.addEventListener('resize', update);
                      }}
                    >
                      {featuredBoard.elements.map((el) => (
                        <BoardElementView key={el.id} element={el} />
                      ))}
                    </div>
                  </div>
                </Link>
              ) : (
                <EmptyState
                  icon={<Palette className="w-5 h-5" />}
                  title={t('dash.createFirstBoard')}
                  description={t('boards.emptyDesc')}
                  action={
                    <Link
                      to="/templates"
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                    >
                      {t('boards.browseTemplates')}
                    </Link>
                  }
                />
              )}
            </section>

            {/* Recent Activity */}
            <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold">{t('dash.recentActivity')}</h2>
                <Link to="/analytics" className="text-xs font-medium text-stone-500 hover:text-[#6D28D9]">
                  {t('nav.analytics')}
                </Link>
              </div>
              {activities.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-stone-400">{t('dash.noActivity')}</p>
              ) : (
                <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                  {activities.slice(0, 6).map((item) => (
                    <li key={item.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                      <span className="text-stone-700 dark:text-stone-300 truncate">{item.description}</span>
                      <span className="text-xs text-stone-400 tabular-nums shrink-0">
                        {format(parseISO(item.createdAt), 'MMM d')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right Column: Deadlines + Reminders */}
          <div className="lg:col-span-5 space-y-6">
            <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
                  <span>{t('dash.upcomingDeadlines')}</span>
                </h2>
                <Link to="/goals" className="text-xs font-medium text-stone-500 hover:text-[#6D28D9]">
                  {t('dash.viewAll')}
                </Link>
              </div>
              {upcomingDeadlines.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-stone-400">{t('dash.noDeadlines')}</p>
              ) : (
                <div className="space-y-3">
                  {upcomingDeadlines.map((g) => {
                    const days = differenceInCalendarDays(parseISO(g.deadline), new Date());
                    const overdue = days < 0;
                    return (
                      <Link
                        key={g.id}
                        to="/goals"
                        className="block rounded-lg border border-stone-100 dark:border-stone-800 p-3.5 hover:border-[#A78BFA] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                            {g.title}
                          </span>
                          <span
                            className={`text-xs font-medium tabular-nums shrink-0 ${
                              overdue ? 'text-rose-600 dark:text-rose-400' : 'text-stone-500 dark:text-stone-400'
                            }`}
                          >
                            {overdue ? `${Math.abs(days)}d overdue` : days === 0 ? t('goals.dueToday') : `${days}d left`}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-1.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#A78BFA]"
                              style={{ width: `${g.progress}%` }}
                            />
                          </div>
                          <span className="text-xs text-stone-500 tabular-nums">{g.progress}%</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#B45309] dark:text-[#FFCBA4]" />
                  <span>{t('dash.todayReminders')}</span>
                </h2>
                <Link to="/reminders" className="text-xs font-medium text-stone-500 hover:text-[#6D28D9]">
                  {t('dash.viewAll')}
                </Link>
              </div>
              {todayReminders.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-stone-400">{t('dash.noReminders')}</p>
              ) : (
                <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                  {todayReminders.map((r) => (
                    <li key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                          {r.title}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          {t(`rem.freq.${r.frequency}`)} · {t(`rem.ch.${r.notificationType}`)}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-stone-600 dark:text-stone-300 shrink-0">
                        {r.reminderTime}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F3EFFF] dark:bg-[#231C35] p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#5B21B6] dark:text-[#DDD6FE] mb-1">
                    {t('nav.calendar')}
                  </p>
                  <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                    Review deadlines & milestones across your month.
                  </p>
                </div>
                <Link
                  to="/calendar"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white dark:bg-[#2E2547] text-[#6D28D9] dark:text-[#DDD6FE] shrink-0"
                >
                  <Target className="w-4 h-4" />
                </Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
