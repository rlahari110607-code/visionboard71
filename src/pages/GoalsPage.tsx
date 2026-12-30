import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { Check, Pencil, Plus, Search, Target, Trash2, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import {
  createGoal,
  createId,
  createNotification,
  deleteGoalDoc,
  listBoards,
  listGoals,
  updateGoalDoc,
} from '../lib/firestoreApi.ts';
import { getFriendlyErrorMessage } from '../lib/firebase.ts';
import { AppShell } from '../components/AppShell.tsx';
import { ConfirmModal, EmptyState } from '../components/ui/Controls.tsx';
import type {
  DisplayGoalStatus,
  Goal,
  GoalCategory,
  GoalPriority,
  GoalStatus,
  Milestone,
  VisionBoard,
} from '../types/models.ts';

const CATEGORIES: GoalCategory[] = [
  'career',
  'health',
  'finance',
  'travel',
  'education',
  'relationships',
  'creativity',
  'mindfulness',
  'lifestyle',
  'personal',
];

function getDisplayStatus(goal: Goal): DisplayGoalStatus {
  if (goal.status === 'completed') return 'completed';
  if (goal.deadline && differenceInCalendarDays(parseISO(goal.deadline), new Date()) < 0) {
    return 'overdue';
  }
  return goal.status;
}

const EMPTY_FORM = () => ({
  title: '',
  description: '',
  category: 'personal' as GoalCategory,
  priority: 'medium' as GoalPriority,
  status: 'in_progress' as GoalStatus,
  progress: 0,
  startDate: new Date().toISOString().slice(0, 10),
  deadline: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  notes: '',
  boardId: '',
  imageUrl: '',
  milestones: [] as Milestone[],
});

export function GoalsPage() {
  const { user, t, notify } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [boards, setBoards] = useState<VisionBoard[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState<'deadline' | 'priority' | 'created' | 'progress'>('deadline');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDate, setNewMilestoneDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Goal | null>(null);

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
        notify(getFriendlyErrorMessage(err), 'error');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user, notify]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const openCreateModal = () => {
    setEditingGoal(null);
    setForm(EMPTY_FORM());
    setNewMilestoneTitle('');
    setNewMilestoneDate('');
    setModalOpen(true);
  };

  const openEditModal = (goal: Goal) => {
    setEditingGoal(goal);
    setForm({
      title: goal.title,
      description: goal.description,
      category: goal.category,
      priority: goal.priority,
      status: goal.status,
      progress: goal.progress,
      startDate: goal.startDate,
      deadline: goal.deadline,
      notes: goal.notes,
      boardId: goal.boardId,
      imageUrl: goal.imageUrl,
      milestones: goal.milestones || [],
    });
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = goals.filter((g) => {
      if (filterCategory !== 'all' && g.category !== filterCategory) return false;
      if (filterStatus !== 'all' && getDisplayStatus(g) !== filterStatus) return false;
      if (q && !g.title.toLowerCase().includes(q) && !g.description.toLowerCase().includes(q)) return false;
      return true;
    });
    const priorityRank: Record<GoalPriority, number> = { high: 0, medium: 1, low: 2 };
    return list.sort((a, b) => {
      if (sortBy === 'priority') return priorityRank[a.priority] - priorityRank[b.priority];
      if (sortBy === 'created') return b.createdAt.localeCompare(a.createdAt);
      if (sortBy === 'progress') return b.progress - a.progress;
      return a.deadline.localeCompare(b.deadline);
    });
  }, [goals, search, filterCategory, filterStatus, sortBy]);

  const handleAddMilestone = () => {
    const title = newMilestoneTitle.trim();
    if (!title) return;
    const ms: Milestone = {
      id: createId('ms'),
      title,
      deadline: newMilestoneDate || form.deadline,
      isCompleted: false,
    };
    const nextMs = [...form.milestones, ms];
    const pct = Math.round((nextMs.filter((m) => m.isCompleted).length / nextMs.length) * 100);
    setForm((prev) => ({ ...prev, milestones: nextMs, progress: pct }));
    setNewMilestoneTitle('');
    setNewMilestoneDate('');
  };

  const handleToggleFormMilestone = (msId: string) => {
    const nextMs = form.milestones.map((m) => (m.id === msId ? { ...m, isCompleted: !m.isCompleted } : m));
    const pct = Math.round((nextMs.filter((m) => m.isCompleted).length / nextMs.length) * 100);
    setForm((prev) => ({
      ...prev,
      milestones: nextMs,
      progress: pct,
      status: pct === 100 ? 'completed' : prev.status === 'completed' ? 'in_progress' : prev.status,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !form.title.trim()) {
      notify('Please enter a goal title.', 'error');
      return;
    }
    setSaving(true);
    try {
      const normalizedProgress = form.status === 'completed' ? 100 : form.progress;
      if (editingGoal) {
        await updateGoalDoc(user.uid, editingGoal.id, { ...form, progress: normalizedProgress });
        setGoals((prev) =>
          prev.map((g) =>
            g.id === editingGoal.id
              ? { ...g, ...form, progress: normalizedProgress, updatedAt: new Date().toISOString() }
              : g,
          ),
        );
        if (editingGoal.status !== 'completed' && form.status === 'completed') {
          confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
          await createNotification(user.uid, {
            title: 'Goal completed',
            message: `Congratulations on finishing "${form.title}"!`,
            type: 'achievement',
            isRead: false,
            relatedId: editingGoal.id,
          });
        }
        notify(t('common.saved'), 'success');
      } else {
        const created = await createGoal(user.uid, { ...form, progress: normalizedProgress });
        setGoals((prev) => [created, ...prev]);
        notify('Goal created.', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleMilestone = async (goal: Goal, msId: string) => {
    if (!user) return;
    const nextMs = goal.milestones.map((m) => (m.id === msId ? { ...m, isCompleted: !m.isCompleted } : m));
    const pct = nextMs.length ? Math.round((nextMs.filter((m) => m.isCompleted).length / nextMs.length) * 100) : goal.progress;
    const nextStatus: GoalStatus = pct === 100 ? 'completed' : goal.status === 'completed' ? 'in_progress' : goal.status;
    try {
      await updateGoalDoc(user.uid, goal.id, {
        title: goal.title,
        milestones: nextMs,
        progress: pct,
        status: nextStatus,
      });
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? { ...g, milestones: nextMs, progress: pct, status: nextStatus } : g)));
      if (goal.status !== 'completed' && nextStatus === 'completed') {
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
      }
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleDelete = async () => {
    if (!user || !pendingDelete) return;
    try {
      await deleteGoalDoc(user.uid, pendingDelete.id);
      setGoals((prev) => prev.filter((g) => g.id !== pendingDelete.id));
      notify(t('common.deleted'), 'success');
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <AppShell
      title={t('goals.title')}
      subtitle={t('goals.subtitle')}
      actions={
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('goals.add')}</span>
        </button>
      }
    >
      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('goals.search')}
            className="w-full rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#A78BFA]"
          />
        </div>

        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] px-3 py-2 text-sm"
        >
          <option value="all">{t('goals.allCategories')}</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{t(`cat.${c}`)}</option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] px-3 py-2 text-sm"
        >
          <option value="all">{t('goals.allStatuses')}</option>
          {(['not_started', 'in_progress', 'completed', 'overdue', 'on_hold'] as DisplayGoalStatus[]).map((s) => (
            <option key={s} value={s}>{t(`status.${s}`)}</option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'deadline' | 'priority' | 'created' | 'progress')}
          className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] px-3 py-2 text-sm"
        >
          <option value="deadline">{t('goals.sortDeadline')}</option>
          <option value="priority">{t('goals.sortPriority')}</option>
          <option value="created">{t('goals.sortCreated')}</option>
          <option value="progress">{t('goals.sortProgress')}</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-stone-200/70 dark:bg-stone-800/70 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Target className="w-5 h-5" />}
          title={t('goals.emptyTitle')}
          description={t('goals.emptyDesc')}
          action={
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
            >
              {t('goals.add')}
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((goal) => {
            const disp = getDisplayStatus(goal);
            const days = goal.deadline ? differenceInCalendarDays(parseISO(goal.deadline), new Date()) : 0;
            return (
              <article
                key={goal.id}
                className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500 dark:text-stone-400 mb-1.5">
                      <span>{t(`cat.${goal.category}`)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t(`priority.${goal.priority}`)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          disp === 'completed'
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : disp === 'overdue'
                              ? 'text-rose-600 dark:text-rose-400 font-medium'
                              : 'text-[#6D28D9] dark:text-[#C4B5FD] font-medium'
                        }
                      >
                        {t(`status.${disp}`)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {disp === 'completed'
                          ? goal.deadline
                          : days < 0
                            ? `${Math.abs(days)} ${t('goals.daysOverdue')}`
                            : days === 0
                              ? t('goals.dueToday')
                              : `${days} ${t('goals.daysLeft')}`}
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                      {goal.title}
                    </h2>
                    {goal.description && (
                      <p className="text-sm text-stone-600 dark:text-stone-400 mt-1 line-clamp-2">
                        {goal.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(goal)}
                      className="p-2 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                      aria-label={t('common.edit')}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(goal)}
                      className="p-2 rounded-lg text-stone-500 hover:text-rose-600 hover:bg-stone-100 dark:hover:bg-stone-800"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4 flex items-center gap-3">
                  <div className="flex-1 h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        disp === 'completed' ? 'bg-emerald-500' : disp === 'overdue' ? 'bg-rose-500' : 'bg-[#A78BFA]'
                      }`}
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-stone-700 dark:text-stone-300 w-10 text-right">
                    {goal.progress}%
                  </span>
                </div>

                {/* Inline Milestones */}
                {goal.milestones && goal.milestones.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {goal.milestones.map((ms) => (
                      <button
                        key={ms.id}
                        type="button"
                        onClick={() => void handleQuickToggleMilestone(goal, ms.id)}
                        className="flex items-center gap-2 text-left text-xs py-1.5 px-2 rounded-lg hover:bg-stone-50 dark:hover:bg-stone-800/60 transition-colors"
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                            ms.isCompleted
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-stone-300 dark:border-stone-600'
                          }`}
                        >
                          {ms.isCompleted && <Check className="w-3 h-3" />}
                        </span>
                        <span className={`truncate flex-1 ${ms.isCompleted ? 'line-through text-stone-400' : 'text-stone-700 dark:text-stone-300'}`}>
                          {ms.title}
                        </span>
                        <span className="text-[11px] text-stone-400 tabular-nums shrink-0">{ms.deadline.slice(5)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Goal Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSave(e)}
            className="w-full max-w-xl my-8 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{editingGoal ? t('goals.edit') : t('goals.add')}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-stone-400 hover:text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                {t('goals.fieldTitle')} *
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#A78BFA]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                {t('goals.fieldDesc')}
              </label>
              <textarea
                rows={2}
                maxLength={1500}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#A78BFA]"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">{t('goals.fieldCategory')}</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as GoalCategory })}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] px-2.5 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{t(`cat.${c}`)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">{t('goals.fieldPriority')}</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as GoalPriority })}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] px-2.5 py-2 text-sm"
                >
                  <option value="low">{t('priority.low')}</option>
                  <option value="medium">{t('priority.medium')}</option>
                  <option value="high">{t('priority.high')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">{t('goals.fieldStatus')}</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as GoalStatus })}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] px-2.5 py-2 text-sm"
                >
                  <option value="not_started">{t('status.not_started')}</option>
                  <option value="in_progress">{t('status.in_progress')}</option>
                  <option value="completed">{t('status.completed')}</option>
                  <option value="on_hold">{t('status.on_hold')}</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">{t('goals.fieldStart')}</label>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">{t('goals.fieldDeadline')}</label>
                <input
                  type="date"
                  value={form.deadline}
                  onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1 tabular-nums">
                  {t('goals.fieldProgress')} ({form.progress}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={form.progress}
                  onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
                  className="w-full accent-[#6D28D9]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">{t('goals.fieldBoard')}</label>
                <select
                  value={form.boardId}
                  onChange={(e) => setForm({ ...form, boardId: e.target.value })}
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] px-2.5 py-2 text-sm"
                >
                  <option value="">{t('goals.noBoard')}</option>
                  {boards.map((b) => (
                    <option key={b.id} value={b.id}>{b.title}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Milestones Editor */}
            <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-2.5">
              <p className="text-xs font-semibold text-stone-600 dark:text-stone-300">{t('goals.milestones')}</p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newMilestoneTitle}
                  onChange={(e) => setNewMilestoneTitle(e.target.value)}
                  placeholder={t('goals.milestonePlaceholder')}
                  className="flex-1 min-w-[160px] rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-1.5 text-sm"
                />
                <input
                  type="date"
                  value={newMilestoneDate}
                  onChange={(e) => setNewMilestoneDate(e.target.value)}
                  className="rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddMilestone}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  {t('goals.addMilestone')}
                </button>
              </div>

              {form.milestones.length > 0 && (
                <ul className="space-y-1.5">
                  {form.milestones.map((ms) => (
                    <li key={ms.id} className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded bg-stone-50 dark:bg-stone-800/60">
                      <button
                        type="button"
                        onClick={() => handleToggleFormMilestone(ms.id)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left"
                      >
                        <Check className={`w-3.5 h-3.5 shrink-0 ${ms.isCompleted ? 'text-emerald-600' : 'text-stone-300'}`} />
                        <span className={`truncate ${ms.isCompleted ? 'line-through text-stone-400' : ''}`}>{ms.title}</span>
                      </button>
                      <span className="text-stone-400 tabular-nums shrink-0">{ms.deadline}</span>
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, milestones: p.milestones.filter((m) => m.id !== ms.id) }))}
                        className="text-stone-400 hover:text-rose-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">{t('goals.fieldNotes')}</label>
              <textarea
                rows={2}
                maxLength={2000}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-medium rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white disabled:opacity-60"
              >
                {saving ? t('common.loading') : t('common.save')}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={t('common.delete')}
        message={t('goals.deleteConfirm')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => void handleDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </AppShell>
  );
}
