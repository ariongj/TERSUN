import type { CmsPage, HomeSection, L10n, Post, Settings } from '@/lib/types';
import { ARTICLES } from './articles';
import { blogSection, servicesSection } from './content';
import { FAQ_ITEMS, INFO_PAGES } from './info';

/** Lengths (de, sq, en) of the first, very short article texts: a post that still has them was never edited. */
const FIRST_TEXTS: Record<string, [number, number, number]> = {'post-bioclimatic': [280, 289, 274], 'post-zip': [229, 188, 189], 'post-winter': [191, 186, 163]};

/** Seeded posts nobody has touched get today's text; everything else stays as it is (the same object). */
export function renewPosts(posts: Post[] | undefined): Post[] {
  return (posts ?? []).map((p) => {
    const old = FIRST_TEXTS[p.id], now = ARTICLES[p.id];
    if (!old || !now || !p.body || p.body.de?.length !== old[0] || p.body.sq?.length !== old[1] || p.body.en?.length !== old[2]) return p;
    return { ...p, body: now.body, readMinutes: now.readMinutes };
  });
}

/** Homepages saved before the services list existed get it (switched off on the homepage; /services shows it). */
export function withServices<T extends HomeSection[] | null | undefined>(home: T): T {
  if (!home || home.some((s) => s.type === 'services')) return home;
  return [...home, servicesSection()] as T;
}

/** The company text said "German fabrics"; the fabrics are Sattler's (Austria) — the makers are named instead. */
export function brandNames(settings: Settings): Settings {
  const a = settings?.about;
  if (!a) return settings;
  return {
    ...settings,
    about: {
      de: a.de?.replace('mit deutschen Motoren und Stoffen', 'mit Becker-Motoren und Sattler-Stoffen'),
      sq: a.sq?.replace('me motorë dhe pëlhura gjermane', 'me motorë Becker dhe pëlhura Sattler'),
      en: a.en?.replace('with German motors and fabrics', 'with Becker motors and Sattler fabrics'),
    },
  };
}

/** Lengths (de, sq, en) of the first, very short information pages. */
const FIRST_PAGES: Record<string, [number, number, number]> = {'pg-delivery': [415, 387, 387], 'pg-terms': [269, 258, 273], 'pg-returns': [193, 164, 152], 'pg-privacy': [234, 231, 204]};

/** Seeded information pages nobody has edited get today's text. */
export function renewPages(pages: CmsPage[] | undefined): CmsPage[] {
  return (pages ?? []).map((p) => {
    const old = FIRST_PAGES[p.id], now = INFO_PAGES[p.id];
    if (!old || !now || !p.body || p.body.de?.length !== old[0] || p.body.sq?.length !== old[1] || p.body.en?.length !== old[2]) return p;
    return { ...p, body: now, updatedAt: new Date().toISOString() };
  });
}

/** The five first FAQ answers (Albanian) and the length of the whole block in all languages.
 *  A block that still has exactly these gets the ten of today. */
const FIRST_ANSWERS = [
  'Zakonisht 3–6 javë pas matjes.',
  'Po – me ekipe tona në Evropë dhe partnerë në SHBA.',
  'Po. E mbyllur, uji largohet i fshehur përmes shtyllave.',
  'Antracit RAL 7016 standard – çdo ngjyrë RAL sipas kërkesës.',
  'Çdo sistem prodhohet me masë. Krijojeni në 3D Builder dhe merrni ofertë brenda 48 orëve.',
];

const FIRST_FAQ_LENGTH = 1410;
const untouchedFaq = (items: { q: L10n; a: L10n }[]) =>
  items.length === FIRST_ANSWERS.length &&
  items.every((it, i) => it.a?.sq === FIRST_ANSWERS[i]) &&
  items.flatMap((it) => [it.q, it.a]).reduce((n, x) => n + (x?.de?.length ?? 0) + (x?.sq?.length ?? 0) + (x?.en?.length ?? 0), 0) === FIRST_FAQ_LENGTH;

export function renewFaq<T extends HomeSection[] | null | undefined>(home: T): T {
  if (!home) return home;
  return home.map((s) => (s.type === 'faq' && untouchedFaq(s.data.items) ? { ...s, data: { ...s.data, items: FAQ_ITEMS } } : s)) as T;
}

/** The advice articles come before the questions on homepages saved without them. */
export function withBlog<T extends HomeSection[] | null | undefined>(home: T): T {
  if (!home || home.some((s) => s.type === 'blog')) return home;
  const at = home.findIndex((s) => s.type === 'faq');
  const list = [...home];
  list.splice(at < 0 ? list.length : at, 0, blogSection());
  return list as T;
}
