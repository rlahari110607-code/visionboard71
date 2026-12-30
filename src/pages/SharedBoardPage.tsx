import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPublicBoard } from '../lib/firestoreApi.ts';
import {
  BoardElementView,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  getTextureClass,
} from '../components/BoardCanvasRenderer.tsx';
import type { PublicBoardSnapshot } from '../types/models.ts';

export function SharedBoardPage() {
  const { boardId } = useParams<{ boardId: string }>();
  const [board, setBoard] = useState<PublicBoardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!boardId) return;
    let active = true;
    (async () => {
      try {
        const snap = await getPublicBoard(boardId);
        if (active) setBoard(snap);
      } catch {
        if (active) setBoard(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [boardId]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#141210] text-[#292524] dark:text-[#F5F2ED]">
      <header className="border-b border-stone-200 dark:border-stone-800 px-6 h-16 flex items-center justify-between">
        <Link to="/" className="text-lg font-bold tracking-tight font-[var(--font-display)]">
          DREAVIQUE
        </Link>
        <Link
          to="/"
          className="px-4 py-2 text-xs font-medium rounded-lg bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
        >
          Create your own board
        </Link>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {loading ? (
          <p className="text-sm text-stone-500 text-center py-20">Loading shared board…</p>
        ) : !board ? (
          <div className="max-w-md mx-auto text-center py-20">
            <h1 className="text-xl font-semibold mb-2">This vision board is private or unavailable</h1>
            <p className="text-sm text-stone-600 dark:text-stone-400 mb-6">
              The owner may have switched sharing off or removed this board.
            </p>
            <Link
              to="/"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6D28D9] text-white"
            >
              Go to DREAVIQUE
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <h1 className="font-serif text-3xl mb-1">{board.title}</h1>
              {board.description && (
                <p className="text-sm text-stone-600 dark:text-stone-400">{board.description}</p>
              )}
            </div>
            <div className="overflow-auto pb-4">
              <div
                style={{
                  width: CANVAS_WIDTH,
                  height: CANVAS_HEIGHT,
                  background: board.background,
                }}
                className={`relative mx-auto rounded-xl border border-stone-300/70 shadow-lg overflow-hidden ${getTextureClass(
                  board.texture,
                  board.background,
                )}`}
              >
                {board.elements.map((el) => (
                  <BoardElementView key={el.id} element={el} />
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
