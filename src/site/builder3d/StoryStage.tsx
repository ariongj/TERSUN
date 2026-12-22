import { useEffect, useRef, useState, type RefObject } from 'react';
import { Lamp, Moon, Sun } from 'lucide-react';
import { defineDict, useDict } from '@/i18n';
import { cn } from '@/lib/utils';
import { createViewer, type Viewer, type ViewerMode } from './viewer';

const D = defineDict({
  de: { studio: 'Studio', day: 'Tag', night: 'Nacht' },
  sq: { studio: 'Studio', day: 'Ditë', night: 'Natë' },
  en: { studio: 'Studio', day: 'Day', night: 'Night' },
});

/** What the story moves: how far the parts are apart, and the part it is talking about. */
export type StoryControl = { explode: (amount: number) => void; focus: (part: string | null) => void };

/**
 * The live scene behind the homepage's builder story (sections/BuilderStory.tsx): the bioclimatic pergola with LED
 * and the lounge, slowly turning, draggable, in Studio, Day or Night. The story takes it apart as the page scrolls.
 */
export default function StoryStage({ control, names, onReady }: { control: RefObject<StoryControl | null>; names: { part: string; title: string }[]; onReady: (ready: boolean) => void }) {
  const t = useDict(D);
  const ref = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const [mode, setMode] = useState<ViewerMode>('studio');
  const [ready, setReady] = useState(false);
  const report = useRef(onReady);
  report.current = onReady;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let v: Viewer | null = null;
    // set the scene up in a quiet moment, so it never interrupts a scroll
    const start = () => {
      v = createViewer(el, {
        // embed: the page keeps scrolling over the scene (no zoom, vertical swipes scroll)
        embed: true,
        glide: 0.32,
        // beside the text on wide screens, above it on phones
        shift: (aspect) => (aspect > 1.05 ? [0.19, 0.05] : [0, -0.12]),
        zoom: (aspect) => (aspect > 1.05 ? 1.14 : Math.min(1.9, 1.35 / aspect) * 0.86),
        onReady: () => {
          setReady(true);
          report.current(true);
        },
      });
      viewer.current = v;
      if (import.meta.env.DEV) (window as unknown as { __viewer?: Viewer }).__viewer = v; // the stills are rendered from here
      v.setDims(false);
      v.update('bioclimatic', { w: 450, d: 350, h: 260, color: '#383e42', layout: 'standard', mount: 'free', side: 'none', led: true, angle: 35 });
      v.setMode('studio');
      v.setAutoRotate(true);
      control.current = { explode: (x) => v?.setExplode(x, 1.3), focus: (p) => v?.setFocus(p) };
    };
    const idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 500 }) : window.setTimeout(start, 60);
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      control.current = null;
      viewer.current = null;
      v?.dispose();
      setReady(false);
      report.current(false);
    };
  }, [control]);

  useEffect(() => {
    // clear of the header and the scene switch above; on wide screens the text has the left side
    const wide = window.innerWidth > window.innerHeight * 1.05;
    viewer.current?.setCallouts(names, { t: 156, b: 90, l: wide ? window.innerWidth * 0.42 : 16, r: wide ? 64 : 16 });
  }, [names, ready]);

  const pick = (m: ViewerMode) => {
    setMode(m);
    viewer.current?.setMode(m);
  };

  return (
    <>
      <div ref={ref} className={cn('absolute inset-0 cursor-grab transition-opacity duration-700 active:cursor-grabbing', ready ? 'opacity-100' : 'opacity-0')} />
      <div className={cn('absolute right-4 top-24 z-20 low:top-[84px] flex rounded-full bg-black/45 p-1 ring-1 ring-white/10 transition-opacity duration-500 sm:right-8', !ready && 'pointer-events-none opacity-0')}>
        {(
          [
            ['studio', <Lamp key="s" className="h-3.5 w-3.5" />],
            ['day', <Sun key="d" className="h-3.5 w-3.5" />],
            ['night', <Moon key="n" className="h-3.5 w-3.5" />],
          ] as const
        ).map(([m, icon]) => (
          <button
            key={m}
            onClick={() => pick(m)}
            aria-pressed={mode === m}
            aria-label={t(m)}
            className={cn('inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition', mode === m ? 'bg-white text-ink' : 'text-white/75 hover:bg-white/10 hover:text-white')}
          >
            {icon}
            <span className="max-sm:hidden">{t(m)}</span>
          </button>
        ))}
      </div>
    </>
  );
}
