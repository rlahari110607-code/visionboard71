import {
  Bookmark,
  CheckCircle2,
  Compass,
  Heart,
  Leaf,
  Moon,
  Plane,
  Star,
  Sun,
  Target,
} from 'lucide-react';
import type { VisionTemplate } from '../types/models.ts';

export function StickerGlyph({
  id,
  color = '#6D28D9',
  className = 'w-full h-full',
}: {
  id: string;
  color?: string;
  className?: string;
}) {
  const props = { className, style: { color }, strokeWidth: 1.5 };
  switch (id) {
    case 'sun':
      return <Sun {...props} />;
    case 'compass':
      return <Compass {...props} />;
    case 'leaf':
      return <Leaf {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'star':
      return <Star {...props} />;
    case 'bookmark':
      return <Bookmark {...props} />;
    case 'plane':
      return <Plane {...props} />;
    case 'target':
      return <Target {...props} />;
    case 'check-seal':
      return <CheckCircle2 {...props} />;
    case 'moon':
      return <Moon {...props} />;
    default:
      return <Compass {...props} />;
  }
}

export function TemplateCover({
  template,
  title,
}: {
  template: VisionTemplate;
  title: string;
}) {
  if (template.previewImage) {
    return (
      <div className="relative h-44 w-full overflow-hidden rounded-t-xl bg-stone-100 dark:bg-stone-800">
        <img
          src={template.previewImage}
          alt={title}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"
          aria-hidden="true"
        />
        <span
          className="absolute bottom-3 left-3 text-xs font-medium text-white/95 tracking-wide"
        >
          {template.elements.length} editable layers
        </span>
      </div>
    );
  }

  // Crafted typographic & geometric editorial preview cards (zero broken images)
  const palettes: Record<
    VisionTemplate['coverMotif'],
    { bg: string; ink: string; sub: string; sample: string; glyph: string }
  > = {
    photo: { bg: '#FFF9F0', ink: '#292524', sub: '#6D28D9', sample: 'Vision', glyph: 'sun' },
    finance: { bg: '#EDF3EC', ink: '#1E3526', sub: '#3F7D58', sample: 'Steady Wealth', glyph: 'target' },
    luxury: { bg: '#1F1C1A', ink: '#FFF9F0', sub: '#D6B894', sample: 'Quiet Elegance', glyph: 'star' },
    selflove: { bg: 'linear-gradient(135deg,#EDE9FE 0%,#FFF9F0 52%,#FFE4CF 100%)', ink: '#292524', sub: '#B1525B', sample: 'Gentle Growth', glyph: 'heart' },
    entrepreneur: { bg: '#FFF9F0', ink: '#292524', sub: '#6D28D9', sample: '01. Ship · Grow', glyph: 'compass' },
    minimalist: { bg: '#F7F5F0', ink: '#292524', sub: '#57534E', sample: 'Less Noise.', glyph: 'moon' },
    blank: { bg: '#FAF9F6', ink: '#57534E', sub: '#A78BFA', sample: 'Blank Canvas', glyph: 'star' },
  };
  const style = palettes[template.coverMotif];

  return (
    <div
      className="relative h-44 w-full overflow-hidden rounded-t-xl flex flex-col justify-between p-5 border-b border-stone-200/70 dark:border-stone-800"
      style={{ background: style.bg, color: style.ink }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium opacity-70">{template.category}</span>
        <div className="w-6 h-6 opacity-80">
          <StickerGlyph id={style.glyph} color={style.sub} />
        </div>
      </div>
      <div>
        <p className="font-serif text-2xl leading-tight tracking-tight">{style.sample}</p>
        <p className="mt-1.5 text-xs opacity-70">
          {template.elements.length === 0 ? 'Start from scratch' : `${template.elements.length} editable layers`}
        </p>
      </div>
    </div>
  );
}
