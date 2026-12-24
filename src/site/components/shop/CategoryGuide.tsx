import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Box, Clock } from 'lucide-react';
import type { Category, Product } from '@/lib/types';
import { Accent, Accordion, Img, Reveal } from '@/components/ui/misc';
import { ButtonLink } from '@/components/ui/Button';
import { defineDict, useDict, useL, useLang } from '@/i18n';
import { money } from '@/lib/format';
import { cn } from '@/lib/utils';
import { COMPARE, GUIDES } from '@/data/guides';
import { usePublishedPosts } from '@/site/components/content/posts';
import { systemForCategory } from '@/site/builder3d/systems';

const T = defineDict({
  de: {
    compareEyebrow: 'Vergleich',
    compareTitle: 'Welches *passt zu Ihnen?*',
    price: 'Preis',
    best: 'Ideal für',
    place: 'Standort',
    size: 'Maße',
    toSize: 'Nach Ihren Maßen',
    warranty: 'Garantie',
    years: '{n} Jahre',
    lead: 'Fertigung',
    days: 'ca. {n} Tage',
    from: 'ab',
    details: 'Ansehen',
    adviceEyebrow: 'Gut zu wissen',
    adviceTitle: 'Bevor Sie *entscheiden*',
    read: 'Artikel lesen',
    min: '{n} Min. Lesezeit',
    buildTitle: 'In Ihren Maßen ansehen',
    buildText: 'Größe, Farbe und Ausstattung einstellen und den Richtpreis sofort sehen.',
    build: '3D-Builder öffnen',
    swipe: 'Zum Vergleichen seitlich wischen',
  },
  sq: {
    compareEyebrow: 'Krahasimi',
    compareTitle: 'Cili *ju përshtatet?*',
    price: 'Çmimi',
    best: 'E mira për',
    place: 'Vendosja',
    size: 'Masat',
    toSize: 'Sipas masave tuaja',
    warranty: 'Garancia',
    years: '{n} vjet',
    lead: 'Prodhimi',
    days: 'rreth {n} ditë',
    from: 'nga',
    details: 'Shikoni',
    adviceEyebrow: 'Mirë të dihet',
    adviceTitle: 'Para se të *vendosni*',
    read: 'Lexo artikullin',
    min: '{n} min lexim',
    buildTitle: 'Shikojeni me masat tuaja',
    buildText: 'Zgjidhni madhësinë, ngjyrën dhe pajisjet dhe shihni menjëherë çmimin orientues.',
    build: 'Hapni 3D Builder',
    swipe: 'Rrëshqitni anash për t’i krahasuar',
  },
  en: {
    compareEyebrow: 'Compare',
    compareTitle: 'Which one *suits you?*',
    price: 'Price',
    best: 'Best for',
    place: 'Placement',
    size: 'Dimensions',
    toSize: 'Made to your size',
    warranty: 'Warranty',
    years: '{n} years',
    lead: 'Manufacturing',
    days: 'approx. {n} days',
    from: 'from',
    details: 'View',
    adviceEyebrow: 'Good to know',
    adviceTitle: 'Before you *decide*',
    read: 'Read the article',
    min: '{n} min read',
    buildTitle: 'See it in your own size',
    buildText: 'Set size, colour and equipment and see the guide price straight away.',
    build: 'Open the 3D Builder',
    swipe: 'Swipe sideways to compare',
  },
});

/** Under the products of a category: the systems side by side, then the questions people ask before they buy. */
export function CategoryGuide({ category, products }: { category: Category; products: Product[] }) {
  const guide = GUIDES[category.slug];
  return (
    <>
      <Compare products={products} />
      {guide && <Advice category={category} slug={category.slug} />}
    </>
  );
}

/* ------------------------------------------------------------------ */
function Compare({ products }: { products: Product[] }) {
  const t = useDict(T);
  const l = useL();
  const lang = useLang();
  // made-to-measure systems only: comparing a heater with a remote control helps nobody
  const list = useMemo(() => products.filter((p) => p.quoteOnly).sort((a, b) => a.price - b.price).slice(0, 4), [products]);
  if (list.length < 2) return null;

  const spec = (p: Product, en: string) => p.specs.find((s) => s.label.en === en);
  /** Sizes as entered in the CMS; a product without any is simply built to size. */
  const sizes = (p: Product) => ['Width', 'Projection', 'Depth', 'Height', 'Single unit'].map((k) => spec(p, k)).filter((s): s is NonNullable<typeof s> => !!s);
  const all: { label: string; cell: (p: Product) => ReactNode }[] = [
    { label: t('best'), cell: (p) => (COMPARE[p.slug] ? l(COMPARE[p.slug].best) : l(p.short)) },
    { label: t('place'), cell: (p) => (COMPARE[p.slug] ? l(COMPARE[p.slug].place) : null) },
    {
      label: t('size'),
      cell: (p) =>
        COMPARE[p.slug]?.size
          ? l(COMPARE[p.slug].size!)
          : sizes(p).length
          ? sizes(p).map((s) => (
              <span key={s.label.en} className="block">
                <span className="text-muted">{l(s.label)}</span> {l(s.value)}
              </span>
            ))
          : t('toSize'),
    },
    { label: t('warranty'), cell: (p) => (p.warrantyYears ? t('years', { n: p.warrantyYears }) : null) },
    { label: t('lead'), cell: (p) => (p.leadDays ? t('days', { n: p.leadDays }) : null) },
  ];
  const rows = all.filter((r) => list.every((p) => r.cell(p) != null)); // a gap would read as "does not have it"

  const head = 'sticky left-0 z-10 bg-white text-left align-top font-semibold text-muted';
  return (
    <section className="container-x mt-20 sm:mt-28">
      <Reveal>
        <div className="eyebrow mb-3">{t('compareEyebrow')}</div>
        <h2 className="display text-[32px] leading-[1.05] text-ink sm:text-[44px]">
          <Accent text={t('compareTitle')} />
        </h2>
        <p className="mt-3 text-[13.5px] text-muted md:hidden">{t('swipe')}</p>
        <div className="mt-6 overflow-x-auto rounded-3xl bg-white ring-1 ring-line sm:mt-10" tabIndex={0} role="region" aria-label={t('compareEyebrow')}>
          <table className="w-full table-fixed border-collapse text-[14px]" style={{ minWidth: 104 + list.length * 190 }}>
            <thead>
              <tr>
                <td className={cn(head, 'w-[104px] p-4 sm:w-[170px] sm:p-6')} />
                {list.map((p) => (
                  <th key={p.id} scope="col" className="p-3 text-left align-top font-normal sm:p-5">
                    <Link to={`/product/${p.slug}`} className="group block">
                      <span className="block aspect-[4/3] max-w-[300px] overflow-hidden rounded-2xl bg-sand">
                        <Img src={p.images[0]} small alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                      </span>
                      <span className="mt-3 block text-[15.5px] font-bold leading-snug text-ink group-hover:text-brand-700">{l(p.name)}</span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-line/70">
                <th scope="row" className={cn(head, 'px-4 py-3.5 sm:px-6')}>
                  {t('price')}
                </th>
                {list.map((p) => (
                  <td key={p.id} className="px-3 py-3.5 align-top sm:px-5">
                    <span className="text-muted">{t('from')}</span> <span className="text-[16px] font-bold tabular-nums text-ink">{money(p.price, lang, { decimals: false })}</span>
                  </td>
                ))}
              </tr>
              {rows.map((r) => (
                <tr key={r.label} className="border-t border-line/70">
                  <th scope="row" className={cn(head, 'px-4 py-3.5 sm:px-6')}>
                    {r.label}
                  </th>
                  {list.map((p) => (
                    <td key={p.id} className="px-3 py-3.5 align-top leading-snug text-ink sm:px-5">
                      {r.cell(p)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-t border-line/70">
                <td className={cn(head, 'px-4 py-4 sm:px-6')} />
                {list.map((p) => (
                  <td key={p.id} className="px-3 py-4 sm:px-5">
                    <ButtonLink to={`/product/${p.slug}`} variant="outline" size="sm" iconRight={<ArrowRight className="h-4 w-4" />} aria-label={`${t('details')}: ${l(p.name)}`}>
                      {t('details')}
                    </ButtonLink>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------------ */
function Advice({ category, slug }: { category: Category; slug: string }) {
  const t = useDict(T);
  const l = useL();
  const guide = GUIDES[slug];
  const post = usePublishedPosts().find((p) => p.slug === guide.post);
  const sys = systemForCategory(category.id);
  return (
    <section className="container-x mt-20 sm:mt-28">
      <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-20">
        <Reveal>
          <div className="eyebrow mb-3">{t('adviceEyebrow')}</div>
          <h2 className="display text-[32px] leading-[1.05] text-ink sm:text-[44px]">
            <Accent text={t('adviceTitle')} />
          </h2>
          <Accordion className="mt-8" items={guide.items.map((it) => ({ title: l(it.q), content: l(it.a) }))} />
        </Reveal>
        <Reveal delay={100} className="grid content-start gap-4 sm:max-lg:grid-cols-2">
          {sys && (
            <Link to={`/3d?system=${sys.id}`} className="group relative isolate flex min-h-[250px] flex-col justify-end overflow-hidden rounded-3xl bg-ink p-6 text-white sm:p-7">
              <Img src="/images/misc/builder-day.webp" small alt="" className="absolute inset-0 -z-10 h-full w-full object-cover transition-transform duration-[1.2s] group-hover:scale-105" />
              <span className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/70 to-ink/10" />
              <span className="display text-[26px] leading-tight">{t('buildTitle')}</span>
              <span className="mt-2 max-w-sm text-[14px] leading-relaxed text-white/80">{t('buildText')}</span>
              <span className="mt-4 inline-flex items-center gap-2 text-[14px] font-semibold">
                <Box className="h-4 w-4 text-brand-200" /> {t('build')} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          )}
          {post && (
            <Link to={`/journal/${post.slug}`} className="group flex gap-4 rounded-3xl bg-white p-3 ring-1 ring-line transition-shadow hover:shadow-[0_24px_50px_-34px_rgba(28,26,23,0.5)]">
              <span className="w-28 shrink-0 overflow-hidden rounded-2xl bg-sand sm:w-32">
                <Img src={post.cover} small alt="" className="h-full min-h-[112px] w-full object-cover" />
              </span>
              <span className="flex min-w-0 flex-col py-2 pr-2">
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
                  <Clock className="h-3.5 w-3.5" /> {t('min', { n: post.readMinutes })}
                </span>
                <span className="display mt-1.5 text-[20px] leading-tight text-ink group-hover:text-brand-700">{l(post.title)}</span>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-[13.5px] font-semibold text-ink">
                  {t('read')} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </span>
            </Link>
          )}
        </Reveal>
      </div>
    </section>
  );
}
