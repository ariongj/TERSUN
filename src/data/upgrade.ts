import type { HomeSection, Post, Settings } from '@/lib/types';
import { ARTICLES } from './articles';
import { servicesSection } from './content';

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
