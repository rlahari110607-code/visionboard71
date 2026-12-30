import React from 'react';
import type { BoardElement, CanvasTexture } from '../types/models.ts';
import { StickerGlyph } from './Stickers.tsx';

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 580;

function fontClass(family?: string) {
  switch (family) {
    case 'serif':
      return 'font-serif';
    case 'display':
      return 'font-[var(--font-display)]';
    case 'mono':
      return 'font-mono';
    default:
      return 'font-sans';
  }
}

export function BoardElementView({
  element,
  assetMap,
  isSelected,
  interactive,
  onPointerDown,
  onResizePointerDown,
  onDoubleClick,
}: {
  element: BoardElement;
  assetMap?: Record<string, string>;
  isSelected?: boolean;
  interactive?: boolean;
  onPointerDown?: (e: React.PointerEvent, el: BoardElement) => void;
  onResizePointerDown?: (e: React.PointerEvent, el: BoardElement) => void;
  onDoubleClick?: (el: BoardElement) => void;
}) {
  const s = element.style || {};
  const rotation = s.rotation ?? 0;
  const imgSrc = element.assetId ? assetMap?.[element.assetId] || element.content : element.content;

  return (
    <div
      data-board-el={element.id}
      tabIndex={interactive ? 0 : undefined}
      onClick={
        interactive
          ? (e) => {
              e.stopPropagation();
            }
          : undefined
      }
      onPointerDown={interactive && onPointerDown ? (e) => onPointerDown(e, element) : undefined}
      onDoubleClick={
        interactive && onDoubleClick
          ? (e) => {
              e.stopPropagation();
              onDoubleClick(element);
            }
          : undefined
      }
      style={{
        position: 'absolute',
        left: element.x,
        top: element.y,
        width: element.width,
        height: element.height,
        zIndex: element.zIndex,
        transform: rotation ? `rotate(${rotation}deg)` : undefined,
        opacity: s.opacity ?? 1,
        touchAction: interactive ? 'none' : undefined,
      }}
      className={`select-none focus:outline-none ${interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${
        isSelected && interactive ? 'ring-2 ring-[#6D28D9] ring-offset-2 ring-offset-transparent' : ''
      }`}
    >
      {element.type === 'text' && (
        <div
          style={{
            backgroundColor: s.backgroundColor || 'transparent',
            color: s.textColor || '#292524',
            fontSize: s.fontSize ?? 16,
            borderRadius: s.borderRadius ?? 0,
            textAlign: s.textAlign ?? 'left',
          }}
          className={`w-full h-full flex flex-col justify-center overflow-hidden leading-snug whitespace-pre-wrap ${fontClass(
            s.fontFamily,
          )} ${s.fontWeight === 'bold' ? 'font-bold' : s.fontWeight === 'semibold' ? 'font-semibold' : 'font-normal'} ${
            s.backgroundColor && s.backgroundColor !== 'transparent' ? 'p-4' : 'px-1'
          } ${s.shadow ? 'shadow-[0_10px_28px_-10px_rgba(41,37,36,0.18)]' : ''}`}
        >
          <div>{element.content}</div>
          {element.subtext && (
            <div className="mt-1.5 text-xs opacity-70 font-sans font-normal">{element.subtext}</div>
          )}
        </div>
      )}

      {element.type === 'quote' && (
        <div
          style={{
            backgroundColor: s.backgroundColor || '#FFF9F0',
            color: s.textColor || '#292524',
            fontSize: s.fontSize ?? 17,
            borderRadius: s.borderRadius ?? 12,
            textAlign: s.textAlign ?? 'left',
          }}
          className={`w-full h-full p-5 flex flex-col justify-center overflow-hidden border border-stone-900/5 ${fontClass(
            s.fontFamily || 'serif',
          )} ${s.shadow ? 'shadow-[0_12px_30px_-12px_rgba(41,37,36,0.2)]' : ''}`}
        >
          <p className="leading-snug">“{element.content}”</p>
          {element.subtext && (
            <p className="mt-2 text-xs font-sans opacity-65">— {element.subtext}</p>
          )}
        </div>
      )}

      {element.type === 'image' && (
        <div
          style={{
            backgroundColor: s.backgroundColor || '#FFFFFF',
            borderRadius: s.borderRadius ?? 8,
          }}
          className={`w-full h-full overflow-hidden flex flex-col ${
            s.frame === 'polaroid'
              ? 'p-2.5 pb-7 shadow-[0_14px_32px_-12px_rgba(41,37,36,0.24)] border border-stone-200/70'
              : s.frame === 'bordered'
                ? 'p-1.5 border border-stone-300/80 shadow-[0_12px_28px_-12px_rgba(41,37,36,0.18)]'
                : s.shadow
                  ? 'shadow-[0_12px_28px_-12px_rgba(41,37,36,0.2)]'
                  : ''
          }`}
        >
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={element.subtext || 'Vision board visual'}
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full min-h-0 flex-1 object-cover rounded-[4px] pointer-events-none"
            />
          ) : (
            <div className="w-full h-full flex-1 flex items-center justify-center bg-stone-100 text-stone-400 text-xs p-2 text-center rounded-[4px]">
              Image unavailable
            </div>
          )}
          {s.frame === 'polaroid' && element.subtext && (
            <p className="text-[11px] text-stone-600 text-center mt-1.5 truncate font-serif">
              {element.subtext}
            </p>
          )}
        </div>
      )}

      {element.type === 'sticker' && (
        <div className="w-full h-full flex items-center justify-center">
          <StickerGlyph id={element.content} color={s.accentColor || '#6D28D9'} />
        </div>
      )}

      {interactive && isSelected && onResizePointerDown && (
        <button
          type="button"
          aria-label="Resize element"
          data-export-ignore="true"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => {
            e.stopPropagation();
            onResizePointerDown(e, element);
          }}
          className="absolute -bottom-2.5 -right-2.5 w-6 h-6 rounded-full bg-[#6D28D9] border-2 border-white shadow-md cursor-nwse-resize z-10"
        />
      )}
    </div>
  );
}

export function getTextureClass(texture: CanvasTexture | undefined, background: string) {
  const isDarkBg = background.toLowerCase().includes('#1f') || background.toLowerCase().includes('#14') || background.toLowerCase().includes('#18');
  if (texture === 'dots') return isDarkBg ? 'canvas-dots-dark' : 'canvas-dots';
  if (texture === 'grid') return 'canvas-grid';
  return '';
}
