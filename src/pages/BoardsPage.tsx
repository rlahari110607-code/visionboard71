import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { Globe, LayoutGrid, Lock, Palette, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { createBoard, deleteBoardDoc, listBoards } from '../lib/firestoreApi.ts';
import { getFriendlyErrorMessage } from '../lib/firebase.ts';
import { AppShell } from '../components/AppShell.tsx';
import { ConfirmModal, EmptyState } from '../components/ui/Controls.tsx';
import type { VisionBoard } from '../types/models.ts';

export function BoardsPage() {
  const { user, t, notify } = useApp();
  const navigate = useNavigate();
  const [boards, setBoards] = useState<VisionBoard[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<VisionBoard | null>(null);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    (async () => {
      try {
        const list = await listBoards(user.uid);
        if (mounted) setBoards(list);
      } catch (err) {
        notify(getFriendlyErrorMessage(err), 'error');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [user, notify]);

  const handleCreateBlank = async () => {
    if (!user || creating) return;
    setCreating(true);
    try {
      const board = await createBoard(user.uid, {
        title: 'My Vision Board',
        description: '',
        templateId: 'blank',
        background: '#FFF9F0',
        texture: 'dots',
        coverImage: '',
        isPublic: false,
        elements: [],
      });
      navigate(`/studio/${board.id}`);
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !pendingDelete) return;
    try {
      await deleteBoardDoc(user.uid, pendingDelete.id);
      setBoards((prev) => prev.filter((b) => b.id !== pendingDelete.id));
      notify(t('common.deleted'), 'success');
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <AppShell
      title={t('boards.title')}
      subtitle={t('boards.subtitle')}
      actions={
        <div className="flex items-center gap-2">
          <Link
            to="/templates"
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{t('boards.browseTemplates')}</span>
          </Link>
          <button
            type="button"
            onClick={() => void handleCreateBlank()}
            disabled={creating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white whitespace-nowrap disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('boards.createBlank')}</span>
          </button>
        </div>
      }
    >
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-xl bg-stone-200/70 dark:bg-stone-800/70 animate-pulse" />
          ))}
        </div>
      ) : boards.length === 0 ? (
        <EmptyState
          icon={<Palette className="w-5 h-5" />}
          title={t('boards.emptyTitle')}
          description={t('boards.emptyDesc')}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => void handleCreateBlank()}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
              >
                {t('boards.createBlank')}
              </button>
              <Link
                to="/templates"
                className="px-4 py-2 text-sm font-medium rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                {t('boards.browseTemplates')}
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {boards.map((board) => (
            <article
              key={board.id}
              className="group rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] overflow-hidden flex flex-col hover:border-[#A78BFA] transition-colors"
            >
              <Link
                to={`/studio/${board.id}`}
                className="relative h-40 w-full flex items-center justify-center overflow-hidden border-b border-stone-100 dark:border-stone-800"
                style={{ background: board.background }}
              >
                {board.coverImage ? (
                  <img
                    src={board.coverImage}
                    alt={board.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <p className="font-serif text-xl text-stone-800/80 px-4 text-center truncate">
                    {board.title}
                  </p>
                )}
              </Link>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <Link
                    to={`/studio/${board.id}`}
                    className="text-sm font-semibold text-stone-900 dark:text-stone-100 hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] block truncate"
                  >
                    {board.title}
                  </Link>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 tabular-nums flex items-center gap-1.5">
                    <span>{board.elements.length} {t('boards.elementsCount')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      {board.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      {board.isPublic ? t('boards.public') : t('boards.private')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{format(parseISO(board.updatedAt), 'MMM d')}</span>
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-stone-800">
                  <Link
                    to={`/studio/${board.id}`}
                    className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline"
                  >
                    {t('boards.open')} →
                  </Link>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(board)}
                    aria-label={t('boards.delete')}
                    className="p-1.5 text-stone-400 hover:text-rose-600 rounded-md hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={t('boards.delete')}
        message={t('boards.deleteConfirm')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => void handleDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </AppShell>
  );
}
