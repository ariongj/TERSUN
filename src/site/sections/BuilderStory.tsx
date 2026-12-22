import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowRight } from 'lucide-react';
import type { HomeSection, L10n } from '@/lib/types';
import { Accent } from '@/components/ui/misc';
import { defineDict, useDict, useL } from '@/i18n';
import { afterHero } from '@/lib/heroReady';
import { cn } from '@/lib/utils';
import type { StoryControl } from '@/site/builder3d/StoryStage';

const load = () => import('@/site/builder3d/StoryStage');
const StoryStage = lazy(load);

const D = defineDict({
  de: { scroll: 'Scrollen Sie – die Pergola öffnet sich', skip: 'Überspringen', step: 'Schritt {n}', yours: 'Und jetzt *Ihre*.', yoursText: 'Jedes Teil in Ihrem Maß und Ihrer Farbe.' },
  sq: { scroll: 'Lëvizni poshtë – pergola hapet', skip: 'Kalo', step: 'Hapi {n}', yours: 'Tani është *radha juaj*.', yoursText: 'Çdo pjesë në masën dhe ngjyrën tuaj.' },
  en: { scroll: 'Scroll – the pergola comes apart', skip: 'Skip', step: 'Step {n}', yours: 'Now make it *yours*.', yoursText: 'Every part in your size and your colour.' },
});
const T = (de: string, sq: string, en: string): L10n => ({ de, sq, en });

/** The parts in the order they leave: `part` as viewer.js calls it, `at` how far the view is apart by then (its WIN). */
const PARTS: { part: string; at: number; name: L10n; title: L10n; text: L10n }[] = [
  {
    part: 'louvres', at: 0.42,
    name: T('Lamellen', 'Fletat', 'Louvres'),
    title: T('Ein Dach, das *atmet*.', 'Çati që *merr frymë*.', 'A roof that *breathes*.'),
    text: T(
      'Die Aluminiumlamellen drehen sich für Licht und Luft und fahren auf Wunsch ganz zum Motor zurück. Geschlossen sind sie wasserdicht.',
      'Fletat e aluminit rrotullohen për dritë dhe ajër dhe tërhiqen deri te motori. Të mbyllura janë të papërshkueshme nga uji.',
      'The aluminium louvres turn for light and air and retract all the way to the motor. Closed, they are watertight.',
    ),
  },
  {
    part: 'beams', at: 0.6,
    name: T('Rahmen mit Rinne', 'Korniza me ulluk', 'Frame with gutter'),
    title: T('Die Rinne ist *im Rahmen*.', 'Ulluku është *brenda kornizës*.', 'The gutter is *in the frame*.'),
    text: T(
      'Der Regen läuft von den Lamellen in die Seitenrinnen und von dort in die Pfosten. Das Rinnenprofil misst 16 × 27 cm.',
      'Shiu kalon nga fletat te ulluqet anësore dhe prej tyre te shtyllat. Profili i ullukut është 16 × 27 cm.',
      'Rain runs from the louvres into the side gutters, and from there into the posts. The gutter profile measures 16 × 27 cm.',
    ),
  },
  {
    part: 'led', at: 0.78,
    name: T('LED-Licht', 'Drita LED', 'LED light'),
    title: T('Licht für *den Abend*.', 'Dritë për *mbrëmjen*.', 'Light for *the evening*.'),
    text: T(
      'Auf Wunsch mit warmen LED-Linien im Rahmen. So bleibt die Terrasse nach Sonnenuntergang offen.',
      'Sipas dëshirës, me vija të ngrohta LED në kornizë. Tarraca mbetet e gjallë edhe pas perëndimit.',
      'If you like, with warm LED lines in the frame, so the terrace stays open after sunset.',
    ),
  },
  {
    part: 'posts', at: 1,
    name: T('Pfosten', 'Shtyllat', 'Posts'),
    title: T('Pfosten, die *mehr tragen*.', 'Shtylla që *bëjnë më shumë*.', 'Posts that *do more*.'),
    text: T(
      '16 × 16 cm Aluminium, werkseitig pulverbeschichtet. Sie tragen das Dach und leiten das Regenwasser verdeckt ab.',
      'Alumin 16 × 16 cm, i ngjyrosur me pluhur në fabrikë. Mbajnë çatinë dhe e largojnë ujin e shiut të fshehur.',
      '16 × 16 cm aluminium, powder-coated at the factory. They carry the roof and drain the rainwater out of sight.',
    ),
  },
];
/** How far apart the view is at the end of each scene: whole, the four parts, whole again. */
const STOPS = [0, ...PARTS.map((p) => p.at), 0];
const SCENES = STOPS.length;

const still = (i: number, tall: boolean) => `/images/misc/story-${i === SCENES - 1 ? 0 : i}${tall ? '-tall' : ''}.webp`;

/**
 * The builder, told by scrolling: the pergola fills the screen, comes apart piece by piece while each part is
 * explained, and snaps together again before the button into the 3D builder. The heading, text and button of the
 * first scene are the ones of the homepage editor. Without WebGL or a graphics chip, and for visitors who asked
 * their device for less motion, the same story runs over still pictures.
 */
export function BuilderStory({ data }: { data: Extract<HomeSection, { type: 'promo' }>['data'] }) {
  const t = useDict(D);
  const l = useL();
  const root = useRef<HTMLElement>(null);
  const control = useRef<StoryControl | null>(null);
  const [scene, setScene] = useState(0);
  const [near, setNear] = useState(false);
  const [live, setLive] = useState<boolean | null>(null); // null: not known yet
  const [ready, setReady] = useState(false);
  const wanted = useRef({ amount: 0, scene: 0 });

  // the 3D code comes while the page is idle, long before the section scrolls into view — but only once the
  // opening photo is on screen, so that on a slow connection it does not hold that photo up
  useEffect(() => {
    let idle = 0;
    const cancel = afterHero(() => {
      idle = window.requestIdleCallback ? window.requestIdleCallback(() => void load(), { timeout: 3000 }) : window.setTimeout(() => void load(), 1500);
    });
    return () => {
      cancel();
      if (idle) (window.cancelIdleCallback ? window.cancelIdleCallback(idle) : window.clearTimeout(idle));
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el || near) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setNear(true), { rootMargin: '100% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setLive(false);
    let gone = false;
    import('@/site/builder3d/viewer').then(
      (v) => !gone && setLive(v.webglAvailable() && !v.softwareWebgl()),
      () => !gone && setLive(false),
    );
    return () => {
      gone = true;
    };
  }, [near]);

  const apply = useCallback(() => {
    const { amount, scene: s } = wanted.current;
    control.current?.explode(amount);
    control.current?.focus(PARTS[s - 1]?.part ?? null);
  }, []);

  // where the page is inside the section decides the scene; each scene does its move in its first half, then rests
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = root.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(0.9999, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
      const i = Math.floor(p * SCENES), inside = Math.min(1, (p * SCENES - i) / 0.55);
      const from = STOPS[Math.max(0, i - 1)];
      wanted.current = { amount: from + (STOPS[i] - from) * inside, scene: i };
      setScene(i);
      apply();
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [apply]);

  const onReady = useCallback(
    (ok: boolean) => {
      setReady(ok);
      if (ok) apply();
    },
    [apply],
  );

  const goTo = (i: number) => {
    const el = root.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY, run = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (run * (i + 0.7)) / SCENES, behavior: 'smooth' });
  };

  const names = useMemo(() => PARTS.map((p) => ({ part: p.part, title: l(p.name) })), [l]);
  const button = (
    <Link to={data.cta.href} className="group pointer-events-auto mt-7 inline-flex h-13 items-center low:mt-4 low:h-11 gap-2 rounded-full bg-brand-300 px-7 text-[15px] font-semibold text-ink transition hover:bg-white">
      {l(data.cta.label)} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
    </Link>
  );
  const panel = (i: number) =>
    cn(
      'absolute inset-x-0 bottom-0 transition-[opacity,transform,visibility] duration-500 ease-out beside:bottom-auto beside:top-1/2 beside:low:top-[61%]',
      i === scene ? 'opacity-100 beside:-translate-y-1/2' : cn('invisible opacity-0', i < scene ? '-translate-y-6 beside:-translate-y-[calc(50%+32px)]' : 'translate-y-6 beside:-translate-y-[calc(50%-32px)]'),
    );
  const heading = 'display mt-3 text-[34px] leading-[1.02] text-white low:mt-2 low:text-[27px]! sm:text-[46px] beside:mt-4 xl:text-[52px] 2xl:text-[62px]';
  const copy = 'mt-3 max-w-md text-[15px] leading-relaxed text-paper/75 beside:mt-5 beside:text-[16.5px] low:mt-2 low:text-[13.5px]!';

  return (
    <section ref={root} className="relative mb-24 h-[460svh] bg-[#141312] sm:mb-32 beside:h-[500svh]">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* stills: the first one until the live scene is there, all of them where there is none */}
        <div className={cn('absolute inset-0 transition-opacity duration-700', ready && 'opacity-0')}>
          {STOPS.slice(0, -1).map((_, i) =>
            i === 0 || live === false ? (
              <picture key={i}>
                <source media="(max-aspect-ratio: 105/100)" srcSet={still(i, true)} />
                <img src={still(i, false)} alt="" loading="lazy" decoding="async" className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-700', (live === false && scene < SCENES - 1 ? scene : 0) === i ? 'opacity-100' : 'opacity-0')} />
              </picture>
            ) : null,
          )}
        </div>
        {live && (
          <Suspense fallback={null}>
            <StoryStage control={control} names={names} onReady={onReady} />
          </Suspense>
        )}

        {/* the text's side of the picture is darker */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,rgb(14_13_12/0.96)_0%,rgb(14_13_12/0.82)_26%,transparent_52%)] beside:bg-[linear-gradient(90deg,rgb(14_13_12/0.9)_0%,rgb(14_13_12/0.6)_30%,transparent_52%)]" />

        <div className="container-x pointer-events-none relative z-10 h-full">
          <div className="relative h-full pb-24 low:pb-20 beside:max-w-[36%] beside:pb-0">
            <div className="relative h-full">
              <div className={panel(0)}>
                <div className="eyebrow text-brand-200">{l(data.eyebrow)}</div>
                <h2 className={heading}>
                  <Accent text={l(data.title)} accentClassName="text-brand-200" />
                </h2>
                {l(data.text) && <p className={cn(copy, 'low:hidden')}>{l(data.text)}</p>}
                {button}
                <div className="mt-6 flex items-center gap-2 text-[13px] low:hidden font-semibold text-paper/60">
                  <ArrowDown className="h-4 w-4 motion-safe:animate-bounce" /> {t('scroll')}
                </div>
              </div>
              {PARTS.map((p, i) => (
                <div key={p.part} className={panel(i + 1)}>
                  <div className="flex items-baseline gap-3 text-brand-200">
                    <span className="display text-[22px] tabular-nums">{i + 1}</span>
                    <span className="h-px w-8 self-center bg-brand-200/50" />
                    <span className="eyebrow text-brand-200">{l(p.name)}</span>
                  </div>
                  <h3 className={heading}>
                    <Accent text={l(p.title)} accentClassName="text-brand-200" />
                  </h3>
                  <p className={copy}>{l(p.text)}</p>
                </div>
              ))}
              <div className={panel(SCENES - 1)}>
                <div className="eyebrow text-brand-200">{l(data.eyebrow)}</div>
                <h3 className={heading}>
                  <Accent text={t('yours')} accentClassName="text-brand-200" />
                </h3>
                <p className={copy}>{t('yoursText')}</p>
                {button}
              </div>
            </div>
          </div>
        </div>

        {/* where we are; a tap goes there */}
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 beside:bottom-8">
          <div className="container-x flex justify-end">
            <div className="pointer-events-auto flex flex-row-reverse items-center rounded-full bg-black/50 px-2.5 ring-1 ring-white/10">
              <div className="flex items-center">
                {STOPS.map((_, i) => (
                  <button key={i} onClick={() => goTo(i)} aria-label={t('step', { n: i + 1 })} aria-current={i === scene ? 'step' : undefined} className="group grid h-9 place-items-center px-1">
                    <span className={cn('block h-1 rounded-full transition-all duration-500', i === scene ? 'w-9 bg-brand-200' : 'w-4 bg-white/25 group-hover:bg-white/60')} />
                  </button>
                ))}
              </div>
              {scene < SCENES - 1 && (
                <button onClick={() => goTo(SCENES - 1)} className="mx-2 h-9 text-[12.5px] font-semibold text-paper/70 transition hover:text-white max-sm:hidden">
                  {t('skip')}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
