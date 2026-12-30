import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { DAILY_AFFIRMATIONS, DAILY_QUOTES } from '../data/templates.ts';
import {
  createId,
  createQuote,
  deleteQuoteDoc,
  listBoards,
  listQuotes,
  saveBoard,
  toggleQuoteFavorite,
} from '../lib/firestoreApi.ts';
import { getFriendlyErrorMessage } from '../lib/firebase.ts';
import { AppShell } from '../components/AppShell.tsx';
import type { QuoteItem, VisionBoard } from '../types/models.ts';

export function MotivationPage() {
  const { user, t, notify } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<QuoteItem[]>([]);
  const [boards, setBoards] = useState<VisionBoard[]>([]);
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [kind, setKind] = useState<QuoteItem['kind']>('checkin');
  const [favOnly, setFavOnly] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const [q, b] = await Promise.all([listQuotes(user.uid), listBoards(user.uid)]);
        if (!active) return;
        setItems(q);
        setBoards(b);
      } catch (err) {
        notify(getFriendlyErrorMessage(err), 'error');
      }
    })();
    return () => {
      active = false;
    };
  }, [user, notify]);

  const dailyQuote = useMemo(() => DAILY_QUOTES[new Date().getDate() % DAILY_QUOTES.length], []);
  const dailyAffirmation = useMemo(() => DAILY_AFFIRMATIONS[new Date().getDate() % DAILY_AFFIRMATIONS.length], []);

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !text.trim()) return;
    try {
      const created = await createQuote(user.uid, {
        text,
        author: author || (kind === 'checkin' ? 'Daily Check-in' : ''),
        kind,
        isFavorite: false,
      });
      setItems((prev) => [created, ...prev]);
      setText('');
      setAuthor('');
      notify(t('common.saved'), 'success');
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleSaveQuoteFavorite = async (qtText: string, qtAuthor: string) => {
    if (!user) return;
    try {
      const created = await createQuote(user.uid, {
        text: qtText,
        author: qtAuthor,
        kind: 'quote',
        isFavorite: true,
      });
      setItems((prev) => [created, ...prev]);
      notify('Saved to favorites.', 'success');
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleAddToBoard = async (qtText: string, qtAuthor: string) => {
    if (!user) return;
    const target = boards[0];
    if (!target) {
      notify('Create a vision board first to add quotes.', 'info');
      navigate('/templates');
      return;
    }
    try {
      const maxZ = target.elements.reduce((m, el) => Math.max(m, el.zIndex), 1);
      const nextElements = [
        ...target.elements,
        {
          id: createId('el'),
          type: 'quote' as const,
          content: qtText,
          subtext: qtAuthor,
          x: 120,
          y: 120,
          width: 300,
          height: 132,
          zIndex: maxZ + 1,
          style: {
            backgroundColor: '#F3EFFF',
            textColor: '#292524',
            fontSize: 16,
            fontFamily: 'serif' as const,
            textAlign: 'left' as const,
            borderRadius: 14,
            shadow: true,
          },
        },
      ];
      await saveBoard(user.uid, target.id, { elements: nextElements });
      notify(`Added to "${target.title}".`, 'success');
      navigate(`/studio/${target.id}`);
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    }
  };

  const displayed = favOnly ? items.filter((i) => i.isFavorite) : items;

  return (
    <AppShell title={t('mot.title')} subtitle={t('mot.subtitle')}>
      <div className="space-y-6">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-[#FFF9F0] dark:bg-[#1C1917] p-6 flex flex-col justify-between gap-5">
            <div>
              <p className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] mb-2">
                {t('mot.dailyQuote')}
              </p>
              <p className="font-serif text-2xl leading-snug">“{dailyQuote.text}”</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleSaveQuoteFavorite(dailyQuote.text, dailyQuote.author)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-white dark:hover:bg-stone-800"
              >
                <Heart className="w-3.5 h-3.5" />
                <span>{t('mot.saveFavorite')}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleAddToBoard(dailyQuote.text, dailyQuote.author)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('mot.addToBoard')}</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F3EFFF] dark:bg-[#231C35] p-6 flex flex-col justify-between gap-5">
            <div>
              <p className="text-xs font-medium text-[#5B21B6] dark:text-[#DDD6FE] mb-2">
                {t('mot.dailyAffirmation')}
              </p>
              <p className="font-serif text-2xl leading-snug">{dailyAffirmation}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleAddToBoard(dailyAffirmation, 'Affirmation')}
              className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#2E2547] text-[#5B21B6] dark:text-[#DDD6FE]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('mot.addToBoard')}</span>
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleSaveEntry(e)}
          className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">{t('mot.checkinTitle')}</h2>
            <div className="flex gap-1.5 text-xs font-medium">
              {(['checkin', 'quote', 'affirmation', 'note'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`px-3 py-1 rounded-lg border capitalize ${
                    kind === k ? 'border-[#6D28D9] bg-[#F3EFFF] text-[#5B21B6]' : 'border-stone-200 dark:border-stone-700'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={2}
            maxLength={600}
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('mot.checkinPlaceholder')}
            className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#A78BFA]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              maxLength={100}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author or tag (optional)"
              className="rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-1.5 text-sm min-w-[200px]"
            />
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium rounded-lg bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
            >
              {t('mot.saveEntry')}
            </button>
          </div>
        </form>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t('mot.savedNotes')}</h2>
            <button
              type="button"
              onClick={() => setFavOnly((v) => !v)}
              className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline"
            >
              {favOnly ? t('mot.allItems') : t('mot.favoritesOnly')}
            </button>
          </div>

          {displayed.length === 0 ? (
            <p className="text-sm text-stone-500">No entries saved yet.</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {displayed.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-stone-400 capitalize mb-1.5">{item.kind}</p>
                    <p className="font-serif text-base leading-relaxed">{item.text}</p>
                    {item.author && <p className="text-xs text-stone-500 mt-2">— {item.author}</p>}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-stone-800">
                    <button
                      type="button"
                      onClick={() => void handleAddToBoard(item.text, item.author)}
                      className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline"
                    >
                      {t('mot.addToBoard')}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) return;
                          await toggleQuoteFavorite(user.uid, item.id, !item.isFavorite);
                          setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, isFavorite: !x.isFavorite } : x)));
                        }}
                        className={`p-1.5 ${item.isFavorite ? 'text-rose-500' : 'text-stone-400'}`}
                        aria-label="Favorite"
                      >
                        <Heart className="w-4 h-4" fill={item.isFavorite ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) return;
                          await deleteQuoteDoc(user.uid, item.id);
                          setItems((prev) => prev.filter((x) => x.id !== item.id));
                        }}
                        className="p-1.5 text-stone-400 hover:text-rose-600"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
