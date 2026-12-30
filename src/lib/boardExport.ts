import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../components/BoardCanvasRenderer.tsx';
import type { BoardElement, VisionBoard } from '../types/models.ts';

const EXPORT_SCALE = 2;
const TRANSPARENT_PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

export function sanitizeExportFilename(title: string | undefined, ext: 'png' | 'pdf'): string {
  const base = (title || 'vision_board')
    .replace(/[^a-z0-9\u0900-\u0DFF_-]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  return `${base || 'vision_board'}.${ext}`;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  if (parts.length < 2) {
    throw new Error('Invalid image data URL');
  }
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(parts[1]);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.position = 'fixed';
  anchor.style.left = '-9999px';
  anchor.style.top = '-9999px';
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => {
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, 1500);
}

function resolveCanvasFontFamily(family?: string): string {
  switch (family) {
    case 'serif':
      return '"Fraunces", "Noto Sans Telugu", "Noto Sans Devanagari", "Noto Sans Tamil", Georgia, serif';
    case 'display':
      return '"Poppins", "Noto Sans Telugu", "Noto Sans Devanagari", "Noto Sans Tamil", system-ui, sans-serif';
    case 'mono':
      return '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
    default:
      return '"DM Sans", "Noto Sans Telugu", "Noto Sans Devanagari", "Noto Sans Tamil", system-ui, sans-serif';
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fillBoardBackground(
  ctx: CanvasRenderingContext2D,
  background: string,
  w: number,
  h: number,
): void {
  const bg = (background || '#FFF9F0').trim();
  const gradMatch = bg.match(/^linear-gradient\(\s*([-\d.]+)deg\s*,(.+)\)$/i);
  if (gradMatch) {
    const angleDeg = parseFloat(gradMatch[1]);
    const angleRad = ((angleDeg - 90) * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;
    const halfLen = (Math.abs(w * Math.cos(angleRad)) + Math.abs(h * Math.sin(angleRad))) / 2;
    const x0 = cx - Math.cos(angleRad) * halfLen;
    const y0 = cy - Math.sin(angleRad) * halfLen;
    const x1 = cx + Math.cos(angleRad) * halfLen;
    const y1 = cy + Math.sin(angleRad) * halfLen;
    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
    const stops = gradMatch[2].split(/,(?![^(]*\))/).map((s) => s.trim());
    stops.forEach((stop, idx) => {
      const m = stop.match(/^(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|[a-zA-Z]+)(?:\s+([\d.]+)%)?$/);
      if (m) {
        const color = m[1];
        const pos = m[2] !== undefined ? parseFloat(m[2]) / 100 : stops.length > 1 ? idx / (stops.length - 1) : 0;
        gradient.addColorStop(Math.max(0, Math.min(1, pos)), color);
      }
    });
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
}

function drawBoardTexture(
  ctx: CanvasRenderingContext2D,
  texture: VisionBoard['texture'],
  background: string,
  w: number,
  h: number,
): void {
  if (texture === 'dots') {
    const lower = background.toLowerCase();
    const isDark = lower.includes('#1f') || lower.includes('#14') || lower.includes('#18');
    ctx.fillStyle = isDark ? 'rgba(255, 249, 240, 0.14)' : 'rgba(41, 37, 36, 0.12)';
    for (let y = 10; y < h; y += 20) {
      for (let x = 10; x < w; x += 20) {
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (texture === 'grid') {
    ctx.strokeStyle = 'rgba(41, 37, 36, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
  }
}

function loadSafeImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    const timer = window.setTimeout(() => resolve(null), 6000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = String(text ?? '').split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih || w <= 0 || h <= 0) return;
  const imgRatio = iw / ih;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (imgRatio > boxRatio) {
    sw = ih * boxRatio;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / boxRatio;
    sy = (ih - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

async function loadStickerSvgImage(
  canvasNode: HTMLElement | null,
  elId: string,
  color: string,
): Promise<HTMLImageElement | null> {
  const svgEl = canvasNode?.querySelector(`[data-board-el="${CSS.escape(elId)}"] svg`);
  if (!svgEl) return null;
  try {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', '128');
    clone.setAttribute('height', '128');
    clone.setAttribute('stroke', color);
    clone.setAttribute('color', color);
    clone.style.color = color;
    const svgString = new XMLSerializer().serializeToString(clone);
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
    return await loadSafeImage(encoded);
  } catch {
    return null;
  }
}

async function renderBoardWithCanvas2D(
  canvasNode: HTMLElement | null,
  board: VisionBoard,
  elements: BoardElement[],
  assetMap: Record<string, string>,
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => window.setTimeout(r, 1200)),
      ]);
    } catch {
      // ignore font wait errors
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH * EXPORT_SCALE;
  canvas.height = CANVAS_HEIGHT * EXPORT_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas renderer');
  }

  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
  fillBoardBackground(ctx, board.background, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawBoardTexture(ctx, board.texture, board.background, CANVAS_WIDTH, CANVAS_HEIGHT);

  const sorted = [...elements].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  for (const el of sorted) {
    const s = el.style || {};
    const x = el.x;
    const y = el.y;
    const w = el.width;
    const h = el.height;
    const rotation = s.rotation ?? 0;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, s.opacity ?? 1));
    ctx.translate(x + w / 2, y + h / 2);
    if (rotation) {
      ctx.rotate((rotation * Math.PI) / 180);
    }
    ctx.translate(-w / 2, -h / 2);

    if (el.type === 'text') {
      const bg = s.backgroundColor || 'transparent';
      const radius = s.borderRadius ?? 0;
      const hasBg = bg && bg !== 'transparent';
      if (hasBg || s.shadow) {
        ctx.save();
        if (s.shadow) {
          ctx.shadowColor = 'rgba(41, 37, 36, 0.16)';
          ctx.shadowBlur = 18;
          ctx.shadowOffsetY = 6;
        }
        if (hasBg) {
          ctx.fillStyle = bg;
          drawRoundedRect(ctx, 0, 0, w, h, radius);
          ctx.fill();
        }
        ctx.restore();
      }
      const padX = hasBg ? 16 : 4;
      const fontSize = s.fontSize ?? 16;
      const lineHeight = fontSize * 1.32;
      const weight = s.fontWeight === 'bold' ? '700' : s.fontWeight === 'semibold' ? '600' : '400';
      const fontFam = resolveCanvasFontFamily(s.fontFamily);
      ctx.font = `${weight} ${fontSize}px ${fontFam}`;
      ctx.fillStyle = s.textColor || '#292524';
      const align = s.textAlign ?? 'left';
      ctx.textAlign = align;
      ctx.textBaseline = 'top';
      const anchorX = align === 'center' ? w / 2 : align === 'right' ? w - padX : padX;
      const maxTextW = Math.max(20, w - padX * 2);

      const mainLines = wrapTextLines(ctx, el.content, maxTextW);
      let subLines: string[] = [];
      if (el.subtext) {
        ctx.font = `400 12px ${resolveCanvasFontFamily('sans')}`;
        subLines = wrapTextLines(ctx, el.subtext, maxTextW);
      }
      const totalH = mainLines.length * lineHeight + (subLines.length ? 6 + subLines.length * 16 : 0);
      let cursorY = Math.max(4, (h - totalH) / 2);

      ctx.font = `${weight} ${fontSize}px ${fontFam}`;
      for (const line of mainLines) {
        ctx.fillText(line, anchorX, cursorY);
        cursorY += lineHeight;
      }
      if (subLines.length) {
        cursorY += 6;
        ctx.save();
        ctx.globalAlpha *= 0.72;
        ctx.font = `400 12px ${resolveCanvasFontFamily('sans')}`;
        for (const line of subLines) {
          ctx.fillText(line, anchorX, cursorY);
          cursorY += 16;
        }
        ctx.restore();
      }
    } else if (el.type === 'quote') {
      const radius = s.borderRadius ?? 12;
      ctx.save();
      if (s.shadow) {
        ctx.shadowColor = 'rgba(41, 37, 36, 0.18)';
        ctx.shadowBlur = 20;
        ctx.shadowOffsetY = 8;
      }
      ctx.fillStyle = s.backgroundColor || '#FFF9F0';
      drawRoundedRect(ctx, 0, 0, w, h, radius);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(41, 37, 36, 0.08)';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, 0.5, 0.5, w - 1, h - 1, radius);
      ctx.stroke();

      const pad = 20;
      const fontSize = s.fontSize ?? 17;
      const lineHeight = fontSize * 1.35;
      const align = s.textAlign ?? 'left';
      const anchorX = align === 'center' ? w / 2 : align === 'right' ? w - pad : pad;
      const maxTextW = Math.max(20, w - pad * 2);
      ctx.fillStyle = s.textColor || '#292524';
      ctx.textAlign = align;
      ctx.textBaseline = 'top';

      ctx.font = `400 ${fontSize}px ${resolveCanvasFontFamily(s.fontFamily || 'serif')}`;
      const quoteLines = wrapTextLines(ctx, `“${el.content}”`, maxTextW);
      const authorH = el.subtext ? 24 : 0;
      let cursorY = Math.max(pad, (h - (quoteLines.length * lineHeight + authorH)) / 2);
      for (const line of quoteLines) {
        ctx.fillText(line, anchorX, cursorY);
        cursorY += lineHeight;
      }
      if (el.subtext) {
        ctx.save();
        ctx.globalAlpha *= 0.65;
        ctx.font = `400 12px ${resolveCanvasFontFamily('sans')}`;
        ctx.fillText(`— ${el.subtext}`, anchorX, cursorY + 8);
        ctx.restore();
      }
    } else if (el.type === 'image') {
      const radius = s.borderRadius ?? 8;
      const isPolaroid = s.frame === 'polaroid';
      const isBordered = s.frame === 'bordered';
      const padL = isPolaroid ? 10 : isBordered ? 6 : 0;
      const padT = isPolaroid ? 10 : isBordered ? 6 : 0;
      const padR = isPolaroid ? 10 : isBordered ? 6 : 0;
      const padB = isPolaroid ? 28 : isBordered ? 6 : 0;

      ctx.save();
      if (isPolaroid || isBordered || s.shadow) {
        ctx.shadowColor = 'rgba(41, 37, 36, 0.2)';
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 9;
      }
      ctx.fillStyle = s.backgroundColor || '#FFFFFF';
      drawRoundedRect(ctx, 0, 0, w, h, radius);
      ctx.fill();
      ctx.restore();

      if (isPolaroid || isBordered) {
        ctx.strokeStyle = isBordered ? 'rgba(168, 162, 158, 0.7)' : 'rgba(214, 211, 209, 0.7)';
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, 0.5, 0.5, w - 1, h - 1, radius);
        ctx.stroke();
      }

      const ix = padL;
      const iy = padT;
      const iw = Math.max(10, w - padL - padR);
      const ih = Math.max(10, h - padT - padB);
      const imgSrc = el.assetId ? assetMap[el.assetId] || el.content : el.content;
      const loaded = await loadSafeImage(imgSrc);

      ctx.save();
      drawRoundedRect(ctx, ix, iy, iw, ih, 4);
      ctx.clip();
      if (loaded) {
        drawImageCover(ctx, loaded, ix, iy, iw, ih);
      } else {
        ctx.fillStyle = '#F5F5F4';
        ctx.fillRect(ix, iy, iw, ih);
        ctx.fillStyle = '#A8A29E';
        ctx.font = `400 11px ${resolveCanvasFontFamily('sans')}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Image unavailable', ix + iw / 2, iy + ih / 2);
      }
      ctx.restore();

      if (isPolaroid && el.subtext) {
        ctx.fillStyle = '#57534E';
        ctx.font = `400 11px ${resolveCanvasFontFamily('serif')}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(el.subtext.slice(0, 48), w / 2, h - 14);
      }
    } else if (el.type === 'sticker') {
      const color = s.accentColor || '#6D28D9';
      const svgImg = await loadStickerSvgImage(canvasNode, el.id, color);
      if (svgImg) {
        const size = Math.min(w, h);
        ctx.drawImage(svgImg, (w - size) / 2, (h - size) / 2, size, size);
      } else {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.36, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}

async function captureBoardPngDataUrl(
  canvasNode: HTMLElement | null,
  board: VisionBoard,
  elements: BoardElement[],
  assetMap: Record<string, string>,
): Promise<string> {
  if (canvasNode) {
    try {
      const dataUrl = await toPng(canvasNode, {
        pixelRatio: EXPORT_SCALE,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        canvasWidth: CANVAS_WIDTH * EXPORT_SCALE,
        canvasHeight: CANVAS_HEIGHT * EXPORT_SCALE,
        style: {
          transform: 'none',
          transformOrigin: 'top left',
          margin: '0',
        },
        skipFonts: true,
        cacheBust: false,
        stylesheetFilter: () => false,
        fetchRequestInit: {
          mode: 'cors',
          credentials: 'omit',
        },
        imagePlaceholder: TRANSPARENT_PIXEL,
        filter: (node) => {
          if (node instanceof HTMLElement && node.dataset.exportIgnore === 'true') {
            return false;
          }
          return true;
        },
      });
      if (dataUrl && dataUrl.startsWith('data:image/png;base64,') && dataUrl.length > 500) {
        return dataUrl;
      }
    } catch (err) {
      console.warn('DOM snapshot export failed; falling back to canvas renderer:', err);
    }
  }

  return renderBoardWithCanvas2D(canvasNode, board, elements, assetMap);
}

export async function exportBoardAsPng(
  canvasNode: HTMLElement | null,
  board: VisionBoard,
  elements: BoardElement[],
  assetMap: Record<string, string>,
): Promise<void> {
  const dataUrl = await captureBoardPngDataUrl(canvasNode, board, elements, assetMap);
  const blob = dataUrlToBlob(dataUrl);
  triggerBlobDownload(blob, sanitizeExportFilename(board.title, 'png'));
}

export async function exportBoardAsPdf(
  canvasNode: HTMLElement | null,
  board: VisionBoard,
  elements: BoardElement[],
  assetMap: Record<string, string>,
): Promise<void> {
  const dataUrl = await captureBoardPngDataUrl(canvasNode, board, elements, assetMap);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [CANVAS_WIDTH, CANVAS_HEIGHT],
    hotfixes: ['px_scaling'],
  });
  pdf.addImage(dataUrl, 'PNG', 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const blob = pdf.output('blob');
  triggerBlobDownload(blob, sanitizeExportFilename(board.title, 'pdf'));
}
