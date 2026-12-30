import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, BarChart3, CheckCircle2, Compass, Flame, Target } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { listBoards, listGoals } from '../lib/firestoreApi.ts';
import { getFriendlyErrorMessage } from '../lib/firebase.ts';
import { AppShell } from '../components/AppShell.tsx';
import { EmptyState } from '../components/ui/Controls.tsx';
import type { Goal, VisionBoard } from '../types/models.ts';

export function AnalyticsPage() {
  const { user, t, notify } = useApp();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [boards, setBoards] = useState<VisionBoard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const [g, b] = await Promise.all([listGoals(user.uid), listBoards(user.uid)]);
        if (!active) return;
        setGoals(g);
        setBoards(b);
      } catch (err) {
        if (active) notify(getFriendlyErrorMessage(err), 'error');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user, notify]);

  const metrics = useMemo(() => {
    const total = goals.length;
    const completed = goals.filter((g) => g.status === 'completed').length;
    const overdue = goals.filter(
      (g) => g.status !== 'completed' && g.deadline && differenceInCalendarDays(parseISO(g.deadline), new Date()) < 0,
    ).length;
    const activeCount = goals.filter((g) => g.status === 'in_progress').length;
    const pending = goals.filter((g) => g.status === 'not_started' || g.status === 'on_hold').length;
    const overall = total === 0 ? 0 : Math.round(goals.reduce((s, g) => s + g.progress, 0) / total);
    const completedMilestones = goals.reduce(
      (sum, g) => sum + (g.milestones?.filter((m) => m.isCompleted).length ?? 0),
      0,
    );

    const catMap = new Map<string, { count: number; sum: number }>();
    goals.forEach((g) => {
      const entry = catMap.get(g.category) ?? { count: 0, sum: 0 };
      catMap.set(g.category, { count: entry.count + 1, sum: entry.sum + g.progress });
    });
    const categoryData = Array.from(catMap.entries()).map(([cat, v]) => ({
      name: t(`cat.${cat}`),
      progress: Math.round(v.sum / v.count),
      count: v.count,
    }));

    const statusData = [
      { name: t('status.completed'), value: completed, color: '#10B981' },
      { name: t('status.in_progress'), value: activeCount, color: '#8B5CF6' },
      { name: t('status.overdue'), value: overdue, color: '#F43F5E' },
      { name: t('status.not_started'), value: pending, color: '#A8A29E' },
    ].filter((d) => d.value > 0);

    return { total, completed, overdue, activeCount, pending, overall, completedMilestones, categoryData, statusData };
  }, [goals, t]);

  const badges = [
    { id: 'first-board', title: 'Visionary', desc: 'Created your first vision board', unlocked: boards.length >= 1, icon: Compass },
    { id: 'first-goal', title: 'Planner', desc: 'Added your first goal', unlocked: metrics.total >= 1, icon: Target },
    { id: 'milestone-5', title: 'Steady Stepper', desc: 'Completed 3+ milestones', unlocked: metrics.completedMilestones >= 3, icon: Flame },
    { id: 'goal-done', title: 'Achiever', desc: 'Completed a full goal', unlocked: metrics.completed >= 1, icon: CheckCircle2 },
    { id: 'multi-board', title: 'Curator', desc: 'Built 3+ vision boards', unlocked: boards.length >= 3, icon: Award },
  ];

  return (
    <AppShell title={t('ana.title')} subtitle={t('ana.subtitle')}>
      {loading ? (
        <div className="h-64 rounded-xl bg-stone-200/70 dark:bg-stone-800/70 animate-pulse" />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="w-5 h-5" />}
          title={t('ana.emptyTitle')}
          description={t('ana.emptyDesc')}
          action={
            <Link to="/goals?new=1" className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6D28D9] text-white">
              {t('goals.add')}
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {[
              { label: t('dash.totalGoals'), val: metrics.total },
              { label: t('dash.completedGoals'), val: metrics.completed },
              { label: t('dash.activeGoals'), val: metrics.activeCount },
              { label: t('status.not_started'), val: metrics.pending },
              { label: t('dash.overdueGoals'), val: metrics.overdue },
              { label: t('dash.overallProgress'), val: `${metrics.overall}%` },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-4">
                <p className="text-xs text-stone-500 dark:text-stone-400 mb-1">{k.label}</p>
                <p className="text-2xl font-semibold tabular-nums">{k.val}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6">
              <h2 className="text-base font-semibold mb-4">{t('ana.categoryTitle')}</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.categoryData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,113,108,0.18)" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#78716C" />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} stroke="#78716C" />
                    <Tooltip formatter={(value) => [`${value}%`, 'Average Progress']} />
                    <Bar dataKey="progress" fill="#A78BFA" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6">
              <h2 className="text-base font-semibold mb-4">{t('ana.statusTitle')}</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.statusData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {metrics.statusData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-stone-600 dark:text-stone-400">
                {metrics.statusData.map((s) => (
                  <span key={s.name} className="inline-flex items-center gap-1.5 tabular-nums">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.name} ({s.value})
                  </span>
                ))}
              </div>
            </div>
          </div>

          <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6">
            <h2 className="text-base font-semibold mb-4">{t('ana.badgesTitle')}</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {badges.map((b) => {
                const Icon = b.icon;
                return (
                  <div
                    key={b.id}
                    className={`rounded-xl border p-4 ${
                      b.unlocked
                        ? 'border-[#C4B5FD] bg-[#F3EFFF]/60 dark:bg-[#2B2242]/50 dark:border-[#6D28D9]'
                        : 'border-stone-200 dark:border-stone-800 opacity-50'
                    }`}
                  >
                    <Icon className={`w-5 h-5 mb-2 ${b.unlocked ? 'text-[#6D28D9] dark:text-[#DDD6FE]' : 'text-stone-400'}`} />
                    <p className="text-sm font-semibold">{b.title}</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{b.desc}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
