import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Palette,
  Printer,
  Quote,
  Redo2,
  Share2,
  Smile,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import {
  createId,
  getBoard,
  isSafeMediaUrl,
  listBoardAssets,
  saveBoard,
  syncPublicBoard,
  uploadBoardAsset,
} from '../lib/firestoreApi.ts';
import { getFriendlyErrorMessage } from '../lib/firebase.ts';
import { exportBoardAsPdf, exportBoardAsPng } from '../lib/boardExport.ts';
import { CANVAS_BACKGROUNDS, CURATED_GALLERY, STICKER_LIBRARY } from '../data/templates.ts';
import {
  BoardElementView,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  getTextureClass,
} from '../components/BoardCanvasRenderer.tsx';
import { StickerGlyph } from '../components/Stickers.tsx';
import type { BoardElement, CanvasTexture, VisionBoard } from '../types/models.ts';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export function StudioPage() {
  const { boardId } = useParams<{ boardId: string }>();
  const { user, t, notify } = useApp();
  const navigate = useNavigate();

  const [board, setBoard] = useState<VisionBoard | null>(null);
  const [elements, setElements] = useState<BoardElement[]>([]);
  const [assetMap, setAssetMap] = useState<Record<string, string>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.9);
  const [previewMode, setPreviewMode] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [loading, setLoading] = useState(true);

  const [past, setPast] = useState<BoardElement[][]>([]);
  const [future, setFuture] = useState<BoardElement[][]>([]);

  const [activePopover, setActivePopover] = useState<null | 'image' | 'sticker' | 'bg' | 'export'>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<null | 'png' | 'pdf'>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const contentInputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragStateRef = useRef<{
    mode: 'drag' | 'resize';
    elId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    moved: boolean;
    snapshot: BoardElement[];
  } | null>(null);
  const hasLoadedRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!user || !boardId) return;
    let active = true;
    (async () => {
      try {
        const [loaded, assets] = await Promise.all([
          getBoard(user.uid, boardId),
          listBoardAssets(user.uid),
        ]);
        if (!active) return;
        if (!loaded) {
          notify('Vision board not found.', 'error');
          navigate('/boards', { replace: true });
          return;
        }
        const map: Record<string, string> = {};
        assets.forEach((a) => {
          map[a.id] = a.dataUrl;
        });
        setAssetMap(map);
        setBoard(loaded);
        setElements(loaded.elements || []);
        hasLoadedRef.current = true;
      } catch (err) {
        notify(getFriendlyErrorMessage(err), 'error');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user, boardId, navigate, notify]);

  const persistBoard = useCallback(
    async (nextElements: BoardElement[], nextMeta?: Partial<VisionBoard>) => {
      if (!user || !boardId || !board) return;
      setSaveState('saving');
      try {
        await saveBoard(user.uid, boardId, {
          title: nextMeta?.title ?? board.title,
          background: nextMeta?.background ?? board.background,
          texture: nextMeta?.texture ?? board.texture,
          elements: nextElements,
        });
        dirtyRef.current = false;
        setSaveState('saved');
      } catch (err) {
        setSaveState('error');
        notify(getFriendlyErrorMessage(err, 'Autosave failed.'), 'error');
      }
    },
    [user, boardId, board, notify],
  );

  // Debounced autosave (>= 1.2s)
  useEffect(() => {
    if (!hasLoadedRef.current || !dirtyRef.current || !board) return;
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void persistBoard(elements);
    }, 1200);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [elements, board?.title, board?.background, board?.texture, persistBoard, board]);

  const commitChange = useCallback(
    (updater: (prev: BoardElement[]) => BoardElement[]) => {
      setElements((prev) => {
        const next = updater(prev);
        setPast((p) => [...p.slice(-24), prev]);
        setFuture([]);
        dirtyRef.current = true;
        return next;
      });
    },
    [],
  );

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [elements, ...f.slice(0, 24)]);
      setElements(previous);
      dirtyRef.current = true;
      return p.slice(0, -1);
    });
  }, [elements]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p.slice(-24), elements]);
      setElements(next);
      dirtyRef.current = true;
      return f.slice(1);
    });
  }, [elements]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (isTyping) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && !previewMode) {
        e.preventDefault();
        commitChange((prev) => prev.filter((el) => el.id !== selectedId));
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, selectedId, previewMode, commitChange]);

  const addElement = (el: Omit<BoardElement, 'id'>) => {
    const id = createId('el');
    commitChange((prev) => [...prev, { ...el, id }]);
    setSelectedId(id);
    setActivePopover(null);
  };

  const maxZ = elements.reduce((m, el) => Math.max(m, el.zIndex), 1);

  const handleAddText = () =>
    addElement({
      type: 'text',
      content: 'Your goal or intention',
      subtext: 'Double-click or edit in sidebar',
      x: 100 + Math.round(Math.random() * 80),
      y: 90 + Math.round(Math.random() * 60),
      width: 260,
      height: 112,
      zIndex: maxZ + 1,
      style: {
        backgroundColor: '#FFFFFF',
        textColor: '#292524',
        fontSize: 18,
        fontFamily: 'display',
        fontWeight: 'semibold',
        textAlign: 'left',
        borderRadius: 12,
        shadow: true,
      },
    });

  const handleAddQuote = () =>
    addElement({
      type: 'quote',
      content: 'Consistent small steps quietly build extraordinary outcomes.',
      subtext: 'Daily Reminder',
      x: 140 + Math.round(Math.random() * 80),
      y: 120 + Math.round(Math.random() * 60),
      width: 300,
      height: 132,
      zIndex: maxZ + 1,
      style: {
        backgroundColor: '#F3EFFF',
        textColor: '#292524',
        fontSize: 17,
        fontFamily: 'serif',
        textAlign: 'left',
        borderRadius: 14,
        shadow: true,
      },
    });

  const handleAddImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url || !isSafeMediaUrl(url)) {
      notify('Please enter a valid http:// or https:// image URL.', 'error');
      return;
    }
    addElement({
      type: 'image',
      content: url,
      subtext: '',
      x: 160,
      y: 100,
      width: 280,
      height: 210,
      zIndex: maxZ + 1,
      style: { frame: 'polaroid', rotation: 0, shadow: true, borderRadius: 6, backgroundColor: '#FFFFFF' },
    });
    setImageUrlInput('');
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingImage(true);
    try {
      const asset = await uploadBoardAsset(user.uid, file);
      setAssetMap((prev) => ({ ...prev, [asset.id]: asset.dataUrl }));
      addElement({
        type: 'image',
        content: '',
        assetId: asset.id,
        subtext: asset.name,
        x: 180,
        y: 110,
        width: 280,
        height: 210,
        zIndex: maxZ + 1,
        style: { frame: 'polaroid', rotation: 0, shadow: true, borderRadius: 6, backgroundColor: '#FFFFFF' },
      });
      notify('Image uploaded to your board.', 'success');
    } catch (err) {
      notify(getFriendlyErrorMessage(err, 'Upload failed.'), 'error');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePointerDownEl = (e: React.PointerEvent, el: BoardElement) => {
    if (previewMode || e.button > 0) return;
    e.stopPropagation();
    setSelectedId(el.id);
    if (activePopover && activePopover !== 'export') {
      setActivePopover(null);
    }
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore environments where synthetic pointer events lack capture IDs
    }
    dragStateRef.current = {
      mode: 'drag',
      elId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      moved: false,
      snapshot: elements,
    };
  };

  const handleResizeDown = (e: React.PointerEvent, el: BoardElement) => {
    if (previewMode || e.button > 0) return;
    e.stopPropagation();
    setSelectedId(el.id);
    dragStateRef.current = {
      mode: 'resize',
      elId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      moved: false,
      snapshot: elements,
    };
  };

  const handleDoubleClickEl = (el: BoardElement) => {
    if (previewMode) return;
    setSelectedId(el.id);
    if (el.type === 'text' || el.type === 'quote') {
      window.setTimeout(() => {
        contentInputRef.current?.focus();
        contentInputRef.current?.select();
      }, 40);
    }
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      const rawDx = e.clientX - ds.startX;
      const rawDy = e.clientY - ds.startY;
      // Ignore tiny micro-jitter on simple clicks
      if (!ds.moved && Math.abs(rawDx) < 3 && Math.abs(rawDy) < 3) return;
      ds.moved = true;

      const dx = rawDx / zoom;
      const dy = rawDy / zoom;
      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== ds.elId) return el;
          if (ds.mode === 'drag') {
            return {
              ...el,
              x: Math.max(0, Math.min(CANVAS_WIDTH - el.width, Math.round(ds.origX + dx))),
              y: Math.max(0, Math.min(CANVAS_HEIGHT - el.height, Math.round(ds.origY + dy))),
            };
          }
          return {
            ...el,
            width: Math.max(52, Math.min(CANVAS_WIDTH - el.x, Math.round(ds.origW + dx))),
            height: Math.max(44, Math.min(CANVAS_HEIGHT - el.y, Math.round(ds.origH + dy))),
          };
        }),
      );
    };
    const onUp = () => {
      const ds = dragStateRef.current;
      if (!ds) return;
      dragStateRef.current = null;
      if (ds.moved) {
        setPast((p) => [...p.slice(-24), ds.snapshot]);
        setFuture([]);
        dirtyRef.current = true;
        setSaveState('saving');
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [zoom]);

  const selected = elements.find((el) => el.id === selectedId) ?? null;

  const updateSelected = (patch: Partial<BoardElement>) => {
    if (!selectedId) return;
    setElements((prev) => prev.map((el) => (el.id === selectedId ? { ...el, ...patch } : el)));
    dirtyRef.current = true;
  };

  const updateSelectedStyle = (stylePatch: Partial<BoardElement['style']>) => {
    if (!selectedId) return;
    setElements((prev) =>
      prev.map((el) => (el.id === selectedId ? { ...el, style: { ...el.style, ...stylePatch } } : el)),
    );
    dirtyRef.current = true;
  };

  const handleDuplicate = () => {
    if (!selected) return;
    addElement({
      ...selected,
      x: Math.min(CANVAS_WIDTH - selected.width, selected.x + 24),
      y: Math.min(CANVAS_HEIGHT - selected.height, selected.y + 24),
      zIndex: maxZ + 1,
    });
  };

  const handleExportPng = async () => {
    if (!canvasRef.current || !board || exportingFormat) return;
    setExportingFormat('png');
    setSelectedId(null);
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => window.setTimeout(resolve, 60)));
    try {
      await exportBoardAsPng(canvasRef.current, board, elements, assetMap);
      notify('PNG exported.', 'success');
    } catch (err) {
      console.error('PNG export failed:', err);
      notify('Could not export PNG. Please try again or use Print to save as image/PDF.', 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportPdf = async () => {
    if (!canvasRef.current || !board || exportingFormat) return;
    setExportingFormat('pdf');
    setSelectedId(null);
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => window.setTimeout(resolve, 60)));
    try {
      await exportBoardAsPdf(canvasRef.current, board, elements, assetMap);
      notify('PDF exported.', 'success');
    } catch (err) {
      console.error('PDF export failed:', err);
      notify('Could not export PDF. Please try again or use Print to save as PDF.', 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleToggleShare = async () => {
    if (!user || !board) return;
    const nextPublic = !board.isPublic;
    try {
      await syncPublicBoard(user.uid, { ...board, elements }, nextPublic, assetMap);
      setBoard({ ...board, isPublic: nextPublic });
      notify(nextPublic ? 'Share link enabled.' : 'Board is now private.', 'success');
    } catch (err) {
      notify(getFriendlyErrorMessage(err), 'error');
    }
  };

  const shareUrl = board ? `${window.location.origin}/shared/${board.id}` : '';

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      notify(t('studio.copied'), 'success');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      notify('Copy the URL shown above.', 'info');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] dark:bg-[#141210] text-stone-500">
        {t('common.loading')}
      </div>
    );
  }

  if (!board) return null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F2ED] dark:bg-[#12100E] text-[#292524] dark:text-[#F5F2ED]">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-40 h-14 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1715] px-3 sm:px-5 flex items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/boards"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t('studio.back')}</span>
          </Link>
          <span className="h-4 w-px bg-stone-200 dark:bg-stone-700" />
          <input
            type="text"
            aria-label="Board title"
            value={board.title}
            maxLength={120}
            onChange={(e) => {
              const title = e.target.value;
              setBoard((prev) => (prev ? { ...prev, title } : prev));
              dirtyRef.current = true;
            }}
            className="bg-transparent text-sm font-semibold text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-[#A78BFA] rounded px-1.5 py-0.5 min-w-[120px] max-w-[260px] truncate"
          />
          <button
            type="button"
            onClick={() => saveState === 'error' && void persistBoard(elements)}
            className={`hidden md:inline-block text-xs whitespace-nowrap ${
              saveState === 'error'
                ? 'text-rose-600 underline'
                : 'text-stone-400 dark:text-stone-500'
            }`}
          >
            {saveState === 'saving'
              ? t('studio.saving')
              : saveState === 'error'
                ? t('studio.saveError')
                : t('studio.saved')}
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={undo}
            disabled={past.length === 0}
            title={t('studio.undo')}
            className="p-2 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-35"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            title={t('studio.redo')}
            className="p-2 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-35"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <span className="hidden sm:block h-4 w-px bg-stone-200 dark:bg-stone-700 mx-1" />

          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
          >
            {previewMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{previewMode ? t('studio.exitPreview') : t('studio.preview')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePopover(activePopover === 'export' ? null : 'export')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{t('studio.export')}</span>
          </button>
        </div>
      </header>

      {/* Studio Secondary Toolbar */}
      {!previewMode && (
        <div className="border-b border-stone-200 dark:border-stone-800 bg-white/90 dark:bg-[#1A1715]/90 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 relative z-30 no-print">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleAddText}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <Type className="w-3.5 h-3.5" />
              <span>{t('studio.addText')}</span>
            </button>
            <button
              type="button"
              onClick={handleAddQuote}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <Quote className="w-3.5 h-3.5" />
              <span>{t('studio.addQuote')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePopover(activePopover === 'image' ? null : 'image')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                activePopover === 'image'
                  ? 'border-[#6D28D9] bg-[#F3EFFF] text-[#5B21B6]'
                  : 'border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{t('studio.addImage')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePopover(activePopover === 'sticker' ? null : 'sticker')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                activePopover === 'sticker'
                  ? 'border-[#6D28D9] bg-[#F3EFFF] text-[#5B21B6]'
                  : 'border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Smile className="w-3.5 h-3.5" />
              <span>{t('studio.addSticker')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePopover(activePopover === 'bg' ? null : 'bg')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                activePopover === 'bg'
                  ? 'border-[#6D28D9] bg-[#F3EFFF] text-[#5B21B6]'
                  : 'border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>{t('studio.background')}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs tabular-nums text-stone-600 dark:text-stone-300">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.45, Math.round((z - 0.1) * 10) / 10))}
              className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="w-10 text-center">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.4, Math.round((z + 0.1) * 10) / 10))}
              className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Image Popover */}
          {activePopover === 'image' && (
            <div className="absolute left-4 top-full mt-2 w-80 max-w-[92vw] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] p-4 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{t('studio.addImage')}</h3>
                <button type="button" onClick={() => setActivePopover(null)} className="text-stone-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 px-3 rounded-lg border border-dashed border-stone-300 dark:border-stone-600 text-xs font-medium flex items-center justify-center gap-2 hover:bg-stone-50 dark:hover:bg-stone-800"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImage ? 'Uploading…' : t('studio.uploadImage')}</span>
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder={t('studio.imageUrlPlaceholder')}
                  className="flex-1 min-w-0 rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#A78BFA]"
                />
                <button
                  type="button"
                  onClick={handleAddImageUrl}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#6D28D9] text-white shrink-0"
                >
                  {t('studio.addFromUrl')}
                </button>
              </div>
              <div>
                <p className="text-xs font-medium text-stone-500 mb-2">{t('studio.gallery')}</p>
                <div className="grid grid-cols-3 gap-2">
                  {CURATED_GALLERY.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        addElement({
                          type: 'image',
                          content: item.url,
                          subtext: item.label,
                          x: 150 + Math.round(Math.random() * 60),
                          y: 90 + Math.round(Math.random() * 60),
                          width: 260,
                          height: 195,
                          zIndex: maxZ + 1,
                          style: {
                            frame: 'polaroid',
                            rotation: 0,
                            shadow: true,
                            borderRadius: 6,
                            backgroundColor: '#FFFFFF',
                          },
                        })
                      }
                      className="rounded overflow-hidden border border-stone-200 dark:border-stone-700 hover:border-[#6D28D9] aspect-[4/3]"
                    >
                      <img src={item.url} alt={item.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Sticker Popover */}
          {activePopover === 'sticker' && (
            <div className="absolute left-24 top-full mt-2 w-72 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] p-4 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold">{t('studio.addSticker')}</h3>
                <button type="button" onClick={() => setActivePopover(null)} className="text-stone-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {STICKER_LIBRARY.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    title={st.label}
                    onClick={() =>
                      addElement({
                        type: 'sticker',
                        content: st.id,
                        x: 200 + Math.round(Math.random() * 120),
                        y: 140 + Math.round(Math.random() * 80),
                        width: 68,
                        height: 68,
                        zIndex: maxZ + 1,
                        style: { accentColor: st.color, rotation: 0 },
                      })
                    }
                    className="h-11 rounded-lg border border-stone-200 dark:border-stone-700 p-2 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center justify-center"
                  >
                    <StickerGlyph id={st.id} color={st.color} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Background Popover */}
          {activePopover === 'bg' && (
            <div className="absolute left-40 top-full mt-2 w-72 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] p-4 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{t('studio.background')}</h3>
                <button type="button" onClick={() => setActivePopover(null)} className="text-stone-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {CANVAS_BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    title={bg.label}
                    onClick={() => {
                      setBoard((prev) => (prev ? { ...prev, background: bg.value } : prev));
                      dirtyRef.current = true;
                    }}
                    className={`h-10 rounded-lg border transition-all ${
                      board.background === bg.value ? 'ring-2 ring-[#6D28D9] border-white' : 'border-stone-300 dark:border-stone-700'
                    }`}
                    style={{ background: bg.value }}
                  />
                ))}
              </div>
              <div>
                <p className="text-xs font-medium text-stone-500 mb-2">{t('studio.texture')}</p>
                <div className="flex gap-1.5">
                  {(['none', 'dots', 'grid'] as CanvasTexture[]).map((tx) => (
                    <button
                      key={tx}
                      type="button"
                      onClick={() => {
                        setBoard((prev) => (prev ? { ...prev, texture: tx } : prev));
                        dirtyRef.current = true;
                      }}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-lg border ${
                        board.texture === tx
                          ? 'border-[#6D28D9] bg-[#F3EFFF] text-[#5B21B6]'
                          : 'border-stone-200 dark:border-stone-700'
                      }`}
                    >
                      {tx === 'none' ? t('studio.textureNone') : tx === 'dots' ? t('studio.textureDots') : t('studio.textureGrid')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Export & Share Modal */}
      {activePopover === 'export' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print">
          <div className="w-full max-w-md rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{t('studio.export')}</h2>
              <button type="button" onClick={() => setActivePopover(null)} className="text-stone-400 hover:text-stone-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => void handleExportPng()}
                className="flex flex-col items-center gap-1.5 p-3 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-60 text-xs font-medium"
              >
                <Download className="w-4 h-4 text-[#6D28D9]" />
                <span>{exportingFormat === 'png' ? 'Exporting…' : 'PNG'}</span>
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => void handleExportPdf()}
                className="flex flex-col items-center gap-1.5 p-3 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-60 text-xs font-medium"
              >
                <Download className="w-4 h-4 text-[#6D28D9]" />
                <span>{exportingFormat === 'pdf' ? 'Exporting…' : 'PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePopover(null);
                  window.setTimeout(() => window.print(), 120);
                }}
                className="flex flex-col items-center gap-1.5 p-3 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-medium"
              >
                <Printer className="w-4 h-4 text-[#6D28D9]" />
                <span>Print</span>
              </button>
            </div>

            <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{t('studio.shareTitle')}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">{t('studio.sharePublic')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleShare()}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    board.isPublic ? 'bg-[#6D28D9]' : 'bg-stone-300 dark:bg-stone-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      board.isPublic ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {board.isPublic && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 min-w-0 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 py-2 text-xs text-stone-700 dark:text-stone-300"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#6D28D9] text-white shrink-0"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied' : t('studio.copyLink')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Workspace Body */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Canvas Viewport */}
        <div
          className="flex-1 overflow-auto p-4 sm:p-8 flex items-start justify-center"
          onClick={(e) => {
            if (e.target === e.currentTarget || e.target === canvasRef.current) {
              setSelectedId(null);
              if (activePopover && activePopover !== 'export') {
                setActivePopover(null);
              }
            }
          }}
        >
          <div
            style={{
              width: CANVAS_WIDTH * zoom,
              height: CANVAS_HEIGHT * zoom,
            }}
            className="relative shrink-0"
          >
            <div
              ref={canvasRef}
              style={{
                width: CANVAS_WIDTH,
                height: CANVAS_HEIGHT,
                background: board.background,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
              className={`print-canvas-only relative rounded-xl shadow-[0_24px_60px_-24px_rgba(41,37,36,0.28)] border border-stone-300/70 dark:border-stone-700 overflow-hidden ${getTextureClass(
                board.texture,
                board.background,
              )}`}
            >
              {elements.length === 0 && !previewMode && (
                <div className="absolute inset-0 flex items-center justify-center p-12 text-center pointer-events-none">
                  <p className="max-w-md text-sm text-stone-500 leading-relaxed">
                    {t('studio.emptyHint')}
                  </p>
                </div>
              )}

              {elements.map((el) => (
                <BoardElementView
                  key={el.id}
                  element={el}
                  assetMap={assetMap}
                  isSelected={selectedId === el.id}
                  interactive={!previewMode}
                  onPointerDown={handlePointerDownEl}
                  onResizePointerDown={handleResizeDown}
                  onDoubleClick={handleDoubleClickEl}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right Inspector Sidebar */}
        {!previewMode && (
          <aside className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1715] p-5 overflow-y-auto shrink-0 no-print">
            <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-4 flex items-center gap-2">
              <Layers className="w-3.5 h-3.5" />
              <span>{t('studio.inspectorTitle')}</span>
            </h2>

            {!selected ? (
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                Select any element on the canvas to edit its text, font, colors, frame, rotation, or layering.
              </p>
            ) : (
              <div className="space-y-4 text-sm">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={handleDuplicate}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t('studio.duplicate')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSelected({ zIndex: maxZ + 1 })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>{t('studio.bringFront')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSelected({ zIndex: Math.max(1, selected.zIndex - 1) })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                    <span>{t('studio.sendBack')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      commitChange((prev) => prev.filter((el) => el.id !== selected.id));
                      setSelectedId(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {(selected.type === 'text' || selected.type === 'quote') && (
                  <>
                    <div>
                      <label className="block text-xs text-stone-500 mb-1">Content</label>
                      <textarea
                        ref={contentInputRef}
                        rows={4}
                        value={selected.content}
                        onChange={(e) => updateSelected({ content: e.target.value })}
                        className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#A78BFA]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-stone-500 mb-1">Subtitle / Author</label>
                      <input
                        type="text"
                        value={selected.subtext ?? ''}
                        onChange={(e) => updateSelected({ subtext: e.target.value })}
                        className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#A78BFA]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-stone-500 mb-1">Font</label>
                        <select
                          value={selected.style.fontFamily ?? 'sans'}
                          onChange={(e) => updateSelectedStyle({ fontFamily: e.target.value as 'sans' | 'display' | 'serif' | 'mono' })}
                          className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1C1917] px-2 py-1.5 text-xs"
                        >
                          <option value="sans">Sans</option>
                          <option value="display">Poppins</option>
                          <option value="serif">Serif</option>
                          <option value="mono">Mono</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-stone-500 mb-1">Size ({selected.style.fontSize ?? 16}px)</label>
                        <input
                          type="range"
                          min={12}
                          max={48}
                          value={selected.style.fontSize ?? 16}
                          onChange={(e) => updateSelectedStyle({ fontSize: Number(e.target.value) })}
                          className="w-full accent-[#6D28D9]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-stone-500 mb-1">Text Color</label>
                        <input
                          type="color"
                          value={selected.style.textColor || '#292524'}
                          onChange={(e) => updateSelectedStyle({ textColor: e.target.value })}
                          className="w-full h-8 rounded cursor-pointer border border-stone-200"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-stone-500 mb-1">Card Fill</label>
                        <input
                          type="color"
                          value={
                            selected.style.backgroundColor && selected.style.backgroundColor !== 'transparent'
                              ? selected.style.backgroundColor
                              : '#FFFFFF'
                          }
                          onChange={(e) => updateSelectedStyle({ backgroundColor: e.target.value })}
                          className="w-full h-8 rounded cursor-pointer border border-stone-200"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateSelectedStyle({ backgroundColor: 'transparent', shadow: false })}
                      className="text-xs text-[#6D28D9] hover:underline"
                    >
                      Make background transparent
                    </button>
                  </>
                )}

                {selected.type === 'image' && (
                  <>
                    <div>
                      <label className="block text-xs text-stone-500 mb-1">Caption</label>
                      <input
                        type="text"
                        value={selected.subtext ?? ''}
                        onChange={(e) => updateSelected({ subtext: e.target.value })}
                        className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-transparent px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-stone-500 mb-1">Frame</label>
                      <div className="flex gap-1.5">
                        {(['polaroid', 'bordered', 'none'] as const).map((fr) => (
                          <button
                            key={fr}
                            type="button"
                            onClick={() => updateSelectedStyle({ frame: fr })}
                            className={`flex-1 py-1.5 text-xs rounded-lg border capitalize ${
                              selected.style.frame === fr
                                ? 'border-[#6D28D9] bg-[#F3EFFF] text-[#5B21B6]'
                                : 'border-stone-200 dark:border-stone-700'
                            }`}
                          >
                            {fr}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {selected.type === 'sticker' && (
                  <div>
                    <label className="block text-xs text-stone-500 mb-1">Sticker Color</label>
                    <input
                      type="color"
                      value={selected.style.accentColor || '#6D28D9'}
                      onChange={(e) => updateSelectedStyle({ accentColor: e.target.value })}
                      className="w-full h-9 rounded cursor-pointer border border-stone-200"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs text-stone-500 mb-1 tabular-nums">
                    Rotation ({selected.style.rotation ?? 0}°)
                  </label>
                  <input
                    type="range"
                    min={-15}
                    max={15}
                    value={selected.style.rotation ?? 0}
                    onChange={(e) => updateSelectedStyle({ rotation: Number(e.target.value) })}
                    className="w-full accent-[#6D28D9]"
                  />
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
