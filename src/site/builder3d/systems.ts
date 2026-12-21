import type { L10n } from '@/lib/types';
import type { SystemType } from './viewer';

const T = (de: string, sq: string, en: string): L10n => ({ de, sq, en });

export type Choice = { id: string; label: L10n; hex?: string };
export type Field =
  | { key: string; kind: 'choice'; label: L10n; choices: Choice[] }
  | { key: string; kind: 'toggle'; label: L10n }
  /** a second size slider (cm, stored as text); at most 10 steps, so a shared link keeps it in one digit */
  | { key: string; kind: 'range'; label: L10n; range: [number, number, number]; step: number; when?: (values: Record<string, string | boolean>) => boolean };

/** Whether a field applies to the chosen form (a range field can belong to one form only). */
export const fieldShown = (f: Field, values: Record<string, string | boolean>) => f.kind !== 'range' || !f.when || f.when(values);

/**
 * A catalogue product the system stands for. `values` are the options that make it this product: they are
 * preselected when the builder opens for it (`/3d?system=…&product=…`) and identify it again when a quote is
 * filed. `dims` adapt the starting size to the product's limits.
 */
export type Variant = { productId: string; values?: Record<string, string>; dims?: { w?: number; d?: number; h?: number } };

export type Span = [number, number];
export type Dims = { w: [number, number, number]; d?: [number, number, number]; h: [number, number, number] };

export interface SystemDef {
  id: SystemType;
  /** catalogue category + the base product (its price is the base of the estimate) */
  categoryId: string;
  productId: string;
  /** the catalogue products of the category, in order of preference */
  variants: Variant[];
  name: L10n;
  image: string;
  dims: Dims;
  /** the manufacturer's size limits of the chosen form, where they differ from `dims` (cm) */
  limits?: (values: Record<string, string | boolean>) => { w?: Span; d?: Span; h?: Span };
  preview: { key: 'angle' | 'open' | 'extension'; label: L10n; min: number; max: number; value: number; unit: string };
  fabric?: boolean;
  fields: Field[];
}

export const FRAME_COLORS: Choice[] = [
  { id: 'RAL 7016', hex: '#383e42', label: T('Anthrazit', 'Antracit', 'Anthracite') },
  { id: 'RAL 9005', hex: '#141416', label: T('Tiefschwarz', 'E zezë', 'Jet black') },
  { id: 'RAL 9016', hex: '#f1f0ea', label: T('Verkehrsweiß', 'E bardhë', 'Traffic white') },
  { id: 'RAL 9007', hex: '#8f8f8c', label: T('Graualuminium', 'Alumin gri', 'Grey aluminium') },
  { id: 'RAL 1036', hex: '#8c6a3a', label: T('Perlgold', 'Ar perle', 'Pearl gold') },
];

export const FABRIC_COLORS: Choice[] = [
  { id: 'charcoal', hex: '#4a4846', label: T('Anthrazit', 'Qymyr', 'Charcoal') },
  { id: 'stone', hex: '#8a8783', label: T('Steingrau', 'Gri guri', 'Stone grey') },
  { id: 'sand', hex: '#cbbfa8', label: T('Sand', 'Rërë', 'Sand') },
  { id: 'pearl', hex: '#e9e6df', label: T('Perlweiß', 'E bardhë perle', 'Pearl white') },
  // the Sattler fabrics of the TERSUN awning flyer (added at the end: a shared link stores the colour's position)
  { id: 'red', hex: '#b3141f', label: T('Rot', 'E kuqe', 'Red') },
  { id: 'yellow', hex: '#f0b51a', label: T('Gelb', 'E verdhë', 'Yellow') },
];

/** The projection the second awning starts with when the two have different projections (cm). */
export const AWNING_D2 = 450;

const led: Field = { key: 'led', kind: 'toggle', label: T('LED-Beleuchtung', 'Ndriçim LED', 'LED lighting') };

export const SYSTEMS: SystemDef[] = [
  {
    id: 'bioclimatic',
    categoryId: 'cat-bioclimatic',
    productId: 'p-bio-free',
    variants: [
      { productId: 'p-bio-free', values: { layout: 'standard', mount: 'free' } },
      { productId: 'p-bio-wall', values: { layout: 'standard', mount: 'wall' } },
      { productId: 'p-bio-double', values: { layout: 'double' }, dims: { w: 900 } },
      { productId: 'p-bio-modular', values: { layout: 'modular' }, dims: { w: 900, d: 700 } },
      // a second unit in front of the first (wall-mounted with a freestanding module): two units, filed as the double
      { productId: 'p-bio-double', values: { layout: 'extend' } },
    ],
    name: T('Bioklimatische Pergola', 'Sistemi Bioklimatik', 'Bioclimatic System'),
    image: '/images/cat/bioclimatic.webp',
    // one unit 200–700 × 200–400 cm (TERSUN brochure); two or four units side by side and one behind the other
    dims: { w: [200, 700, 450], d: [200, 400, 350], h: [220, 300, 260] },
    limits: (v) => ({
      w: v.layout === 'double' || v.layout === 'modular' ? [400, 1400] : undefined,
      d: v.layout === 'modular' || v.layout === 'extend' ? [400, 800] : undefined,
    }),
    // 0–50 %: the louvres turn up to 90°, 50–100 %: they slide back and stack at the motor
    preview: { key: 'angle', label: T('Öffnung der Lamellen', 'Hapja e lamelave', 'Louvre opening'), min: 0, max: 100, value: 30, unit: '%' },
    fields: [
      { key: 'layout', kind: 'choice', label: T('Ausführung', 'Versioni', 'Version'), choices: [
        { id: 'standard', label: T('Standard', 'Standard', 'Standard') },
        { id: 'double', label: T('Doppel', 'Dyshe', 'Double') },
        { id: 'modular', label: T('Modular', 'Modulare', 'Modular') },
        { id: 'extend', label: T('Mit Zusatzmodul', 'Me modul shtesë', 'With extra module') },
      ] },
      { key: 'mount', kind: 'choice', label: T('Montage', 'Montimi', 'Mounting'), choices: [
        { id: 'free', label: T('Freistehend', 'E pavarur', 'Freestanding') },
        { id: 'wall', label: T('Wand', 'Në mur', 'Wall') },
      ] },
      { key: 'side', kind: 'choice', label: T('Seiten', 'Anësoret', 'Sides'), choices: [
        { id: 'none', label: T('Offen', 'E hapur', 'Open') },
        { id: 'zip', label: T('ZIP', 'Zip', 'ZIP') },
        { id: 'guillotine', label: T('Guillotine', 'Guillotine', 'Guillotine') },
        { id: 'slide', label: T('Slide', 'Slide', 'Slide') },
        { id: 'panel', label: T('Paneele', 'Panele', 'Panels') },
      ] },
      led,
    ],
  },
  {
    id: 'glassroof',
    categoryId: 'cat-glass-roof',
    productId: 'p-glass-wall',
    variants: [
      { productId: 'p-glass-wall', values: { layout: 'wall' } },
      { productId: 'p-glass-free', values: { layout: 'free' } },
      { productId: 'p-glass-l', values: { layout: 'l-shape' } },
      // the double roof stands on its own posts: no product of its own, filed as the freestanding roof
      { productId: 'p-glass-free', values: { layout: 'double' }, dims: { d: 600 } },
    ],
    name: T('Glasdach', 'Mbulojë Xhami', 'Glass Roof'),
    image: '/images/cat/glass-roof.webp',
    // projection 100–400 cm; one field per 350 cm of width (2 posts to 350, 3 to 700, 4 to 1050)
    dims: { w: [100, 1050, 500], d: [100, 400, 350], h: [200, 300, 240] },
    limits: (v) => ({ d: v.layout === 'double' ? [200, 800] : undefined }),
    preview: { key: 'extension', label: T('Markise', 'Tenda', 'Awning'), min: 0, max: 100, value: 0, unit: '%' },
    fields: [
      { key: 'layout', kind: 'choice', label: T('Bauform', 'Forma', 'Configuration'), choices: [
        { id: 'wall', label: T('Standard (Wand)', 'Standard (në mur)', 'Standard (wall)') },
        { id: 'free', label: T('Freistehend', 'Vetëqëndrim', 'Freestanding') },
        { id: 'l-shape', label: T('Freistehend mit Knick', 'Vetëqëndrim me thyerje', 'Freestanding with a corner') },
        { id: 'double', label: T('Doppel mit Konstruktion', 'Dyshe me konstruksion', 'Double with frame') },
      ] },
      { key: 'glass', kind: 'choice', label: T('Glas', 'Xhami', 'Glass'), choices: [
        { id: 'clear', label: T('Transparent', 'Transparent', 'Clear') },
        { id: 'milky', label: T('Milchglas', 'Qumësht', 'Frosted') },
        { id: 'tinted', label: T('Getönt', 'I errësuar', 'Tinted') },
      ] },
      led,
    ],
  },
  {
    id: 'awning',
    categoryId: 'cat-awning',
    productId: 'p-awning',
    variants: [{ productId: 'p-awning' }, { productId: 'p-awning-combo' }],
    name: T('Aufglasmarkise', 'Tendë mbi Xham', 'Glass Roof Awning'),
    image: '/images/cat/awning.webp',
    // TERSUN flyer: one awning 100–600 cm wide, 100–500 cm projection; the double forms are two of them side by side
    dims: { w: [100, 600, 500], d: [100, 500, 350], h: [200, 300, 240] },
    limits: (v) => ({ w: v.form === 'double' || v.form === 'double-diff' ? [200, 1200] : undefined }),
    preview: { key: 'extension', label: T('Ausfahrt', 'Hapja', 'Extension'), min: 0, max: 100, value: 80, unit: '%' },
    fabric: true,
    fields: [
      { key: 'form', kind: 'choice', label: T('Montageform', 'Forma e montimit', 'Mounting form'), choices: [
        { id: 'single', label: T('Separat montiert', 'E montuar veçmas', 'Installed separately') },
        { id: 'double', label: T('Doppelt montiert', 'E montuar dyshe', 'Double installation') },
        { id: 'double-diff', label: T('Doppelt, unterschiedliche Ausladung', 'Dyshe me shtrirje të ndryshme', 'Double with different extensions') },
      ] },
      // the size sliders are the right awning; this one is the left awning (longer by default, as in the flyer)
      { key: 'd2', kind: 'range', label: T('Ausladung links', 'Shtrirja majtas', 'Left projection'), range: [100, 500, AWNING_D2], step: 50, when: (v) => v.form === 'double-diff' },
      led,
    ],
  },
  {
    id: 'guillotine',
    categoryId: 'cat-guillotine',
    productId: 'p-guillotine',
    variants: [{ productId: 'p-guillotine' }, { productId: 'p-guillotine-balcony', dims: { w: 300 } }],
    name: T('Guillotine Premium', 'Guillotine Premium', 'Guillotine Premium'),
    image: '/images/cat/guillotine.webp',
    // width 100–340 cm; the height decides the panels: 2 up to 200 cm, 3 up to 320 cm, 4 (special system) up to 420 cm
    dims: { w: [100, 340, 300], h: [150, 420, 250] },
    preview: { key: 'open', label: T('Öffnung', 'Hapja', 'Opening'), min: 0, max: 100, value: 35, unit: '%' },
    fields: [
      { key: 'glass', kind: 'choice', label: T('Glas', 'Xhami', 'Glass'), choices: [
        { id: 'insulated', label: T('Isolierglas', 'Termopan', 'Insulated') },
        { id: 'safety', label: T('Sicherheitsglas', 'Xham sigurie', 'Safety glass') },
      ] },
    ],
  },
  {
    id: 'slide',
    categoryId: 'cat-slide',
    productId: 'p-slide',
    variants: [{ productId: 'p-slide' }, { productId: 'p-slide-wintergarden' }],
    name: T('Slide Luxury', 'Slide Luxury', 'Slide Luxury'),
    image: '/images/cat/slide.webp',
    // TERSUN flyer: height 100–300 cm; the width range follows the number of glass panels (SLIDE_WIDTHS)
    dims: { w: [150, 800, 400], h: [100, 300, 240] },
    limits: (v) => ({ w: SLIDE_WIDTHS[String(v.tracks)] }),
    preview: { key: 'open', label: T('Öffnung', 'Hapja', 'Opening'), min: 0, max: 100, value: 30, unit: '%' },
    fields: [
      { key: 'tracks', kind: 'choice', label: T('Glasscheiben', 'Xhamat', 'Glass panels'), choices: ['2', '3', '4', '5', '6', '8'].map((n) => ({ id: n, label: T(n, n, n) })) },
    ],
  },
  {
    id: 'zip',
    categoryId: 'cat-zip',
    productId: 'p-zip',
    variants: [{ productId: 'p-zip' }, { productId: 'p-zip-facade', values: { mount: 'free' } }],
    name: T('ZIP-Screen', 'Perde Zip', 'ZIP Screen'),
    image: '/images/cat/zip.webp',
    // width 100–450 cm, height 100–350 cm
    dims: { w: [100, 450, 300], h: [100, 350, 250] },
    preview: { key: 'open', label: T('Hochgefahren', 'E ngritur', 'Raised'), min: 0, max: 100, value: 25, unit: '%' },
    fabric: true,
    fields: [
      { key: 'mount', kind: 'choice', label: T('Montage', 'Montimi', 'Mounting'), choices: [
        { id: 'glassroof', label: T('Am Glasdach', 'Në mbulojë', 'On a glass roof') },
        { id: 'bioclimatic', label: T('An der Bioclimatic', 'Në bioklimatike', 'On a bioclimatic') },
        { id: 'pergola', label: T('An der Pergola', 'Në pergolë', 'On a pergola') },
        { id: 'free', label: T('Separat', 'Veçmas', 'Stand-alone') },
      ] },
    ],
  },
];

/**
 * Slide Luxury: the width each number of glass panels covers (cm, TERSUN flyer). 6 and 8 panels open to both
 * sides; the flyer gives no width for 8: 500–800 cm is TERSUN's decision (at most 100 cm a panel, as the others).
 */
export const SLIDE_WIDTHS: Record<string, Span> = { '2': [150, 200], '3': [200, 300], '4': [250, 400], '5': [300, 500], '6': [400, 600], '8': [500, 800] };

/** Guillotine: the number of glass panels the height takes (2 to 200 cm, 3 to 320 cm, 4 above). */
export const guillotinePanels = (h: number) => (h <= 200 ? 2 : h <= 320 ? 3 : 4);

/** The size sliders for a form: the system's ranges narrowed or widened by its limits, the default kept inside. */
export function dimsOf(s: SystemDef, values: Record<string, string | boolean>): Dims {
  const lim = s.limits?.(values) ?? {};
  const fit = (r: [number, number, number], span?: Span): [number, number, number] => {
    const [min, max] = span ?? [r[0], r[1]];
    return [min, max, Math.min(max, Math.max(min, r[2]))];
  };
  return { w: fit(s.dims.w, lim.w), ...(s.dims.d ? { d: fit(s.dims.d, lim.d) } : {}), h: fit(s.dims.h, lim.h) };
}

/** Keep a size inside the limits of its form (after a change of form, or from an old address). */
export function fitSize<T extends { w: number; d: number; h: number; values: Record<string, string | boolean> }>(s: SystemDef, st: T): T {
  const r = dimsOf(s, st.values);
  const c = (v: number, [min, max]: [number, number, number]) => Math.min(max, Math.max(min, v));
  return { ...st, w: c(st.w, r.w), d: r.d ? c(st.d, r.d) : st.d, h: c(st.h, r.h) };
}

export const systemById = (id: string | null | undefined) => SYSTEMS.find((s) => s.id === id);
export const systemForCategory = (categoryId: string) => SYSTEMS.find((s) => s.categoryId === categoryId);
/** The system that builds a catalogue product (for `/3d?product=…` without a system). */
export const systemForProduct = (productId: string | null | undefined) => SYSTEMS.find((s) => s.variants.some((v) => v.productId === productId));

const fits = (v: Variant, values: Record<string, string | boolean>) => !v.values || Object.entries(v.values).every(([k, x]) => values[k] === x);

/**
 * The product a configuration is quoted as: the one the builder was opened for while the chosen options still
 * match it, otherwise the first product of the system that matches them.
 */
export function productFor(s: SystemDef, values: Record<string, string | boolean>, requested?: string | null) {
  const pick = (requested && s.variants.find((v) => v.productId === requested && fits(v, values))) || s.variants.find((v) => fits(v, values));
  return pick ? pick.productId : s.productId;
}
