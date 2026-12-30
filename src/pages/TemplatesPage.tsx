import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../contexts/AppContext.tsx';
import { BLANK_TEMPLATE, VISION_TEMPLATES } from '../data/templates.ts';
import { createBoard, createId } from '../lib/firestoreApi.ts';
import { getFriendlyErrorMessage } from '../lib/firebase.ts';
import { AppShell } from '../components/AppShell.tsx';
import { TemplateCover } from '../components/Stickers.tsx';
import type { VisionTemplate } from '../types/models.ts';

export function TemplatesPage() {
  const { user, t, notify } = useApp();
  const navigate = useNavigate();
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const allTemplates = [BLANK_TEMPLATE, ...VISION_TEMPLATES];
  const categories = ['all', 'lifestyle', 'education', 'career', 'finance', 'travel', 'health', 'mindfulness', 'personal'];

  const filtered =
    categoryFilter === 'all'
      ? allTemplates
      : allTemplates.filter((tpl) => tpl.category === categoryFilter || tpl.id === 'blank');

  const handleApply = async (tpl: VisionTemplate) => {
    if (!user || applyingId) return;
    setApplyingId(tpl.id);
    try {
      const board = await createBoard(user.uid, {
        title: t(tpl.titleKey),
        description: t(tpl.descKey),
        templateId: tpl.id,
        background: tpl.background,
        texture: tpl.texture,
        coverImage: tpl.previewImage ?? '',
        isPublic: false,
        elements: tpl.elements.map((el, i) => ({
          ...el,
          id: createId(`el${i}`),
        })),
      });
      notify(`Created "${board.title}"`, 'success');
      navigate(`/studio/${board.id}`);
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <AppShell title={t('templates.title')} subtitle={t('templates.subtitle')}>
      <div className="mb-6 flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              categoryFilter === cat
                ? 'border-[#6D28D9] bg-[#F3EFFF] text-[#5B21B6] dark:border-[#A78BFA] dark:bg-[#2B2242] dark:text-[#DDD6FE]'
                : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {cat === 'all' ? t('common.all') : t(`cat.${cat}`)}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((tpl) => (
          <article
            key={tpl.id}
            className="group rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] overflow-hidden flex flex-col hover:border-[#A78BFA] transition-colors"
          >
            <TemplateCover template={tpl} title={t(tpl.titleKey)} />
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs text-stone-500 dark:text-stone-400 mb-1">
                  {t(`cat.${tpl.category}`)}
                </p>
                <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100 mb-1.5">
                  {t(tpl.titleKey)}
                </h2>
                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  {t(tpl.descKey)}
                </p>
              </div>

              <button
                type="button"
                disabled={applyingId === tpl.id}
                onClick={() => void handleApply(tpl)}
                className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white transition-colors disabled:opacity-60"
              >
                {applyingId === tpl.id ? t('templates.applying') : t('templates.apply')}
              </button>
            </div>
          </article>
        ))}
      </div>
    </AppShell>
  );
}
