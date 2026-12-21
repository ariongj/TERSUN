import type { L10n } from '@/lib/types';
import type { PriceFormula, Surcharge } from '@/lib/priceFormula';
import { AWNING_D2, dimsOf, guillotinePanels, type SystemDef } from './systems';

const T = (de: string, sq: string, en: string): L10n => ({ de, sq, en });

/** The part of a builder configuration the price depends on (sizes in cm). */
export type Sized = { w: number; d: number; h: number; preview: number; values: Record<string, string | boolean> };

/** The second wing of a glass roof with a corner (cm), as the viewer builds it: 60 % of the width, 2.5–4 m long, as deep as the roof. */
export const lWing = (s: SystemDef, st: Sized) => (s.id === 'glassroof' && st.values.layout === 'l-shape' ? Math.min(Math.max(250, st.w * 0.6), 400) : 0);

/** Covered area in cm²: roofs width × depth (plus the wing of a corner roof), walls and screens width × height. */
export const areaOf = (s: SystemDef, st: Sized) => {
  // two awnings with different projections: each covers half the width at its own depth
  if (s.id === 'awning' && st.values.form === 'double-diff') return (st.w / 2) * (st.d + awningD2(st));
  return s.dims.d ? (st.w + lWing(s, st)) * st.d : st.w * st.h;
};

/** The projection of the second awning (cm) when the two have different projections. */
export const awningD2 = (st: Sized) => Number(st.values.d2) || AWNING_D2;

/** The options a system starts with (first choice of each field, toggles on). */
export function defaultValues(s: SystemDef) {
  const values: Record<string, string | boolean> = {};
  for (const f of s.fields) values[f.key] = f.kind === 'toggle' ? true : f.kind === 'range' ? String(f.range[2]) : f.choices[0].id;
  if (s.id === 'slide') values.tracks = '4';
  return values;
}

/** The size and options a system opens with: the reference configuration of the price list. */
export function referenceConfig(s: SystemDef): Sized {
  const values = defaultValues(s);
  const r = dimsOf(s, values);
  return { w: r.w[2], d: r.d?.[2] ?? 0, h: r.h[2], preview: s.preview.value, values };
}

export interface PriceLine {
  key: string;
  label: L10n;
  /** how the amount came about, e.g. "15,8 m² × 345 €" (language-neutral) */
  detail?: string;
  amount: number;
}

export interface Price {
  lines: PriceLine[];
  /** material, before installation */
  material: number;
  installation: number;
  /** what the customer pays, VAT included, rounded to €10 */
  total: number;
  areaM2: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const n1 = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');

/**
 * The price of a configuration, line by line, from the formula management maintains:
 * base + area + option surcharges + LED (at least the system's minimum), plus installation.
 */
export function priceOf(f: PriceFormula, s: SystemDef, st: Sized): Price {
  const rule = f.systems[s.id];
  const areaM2 = areaOf(s, st) / 10000;
  const lines: PriceLine[] = [];
  if (!rule) return { lines, material: 0, installation: 0, total: 0, areaM2 };

  const core = rule.fixed + rule.perM2 * areaM2;
  lines.push({ key: 'base', label: T('Grundkonstruktion', 'Konstruksioni bazë', 'Base structure'), amount: r2(rule.fixed) });
  lines.push({ key: 'area', label: T('Fläche', 'Sipërfaqja', 'Area'), detail: `${n1(areaM2)} m² × ${rule.perM2} €`, amount: r2(rule.perM2 * areaM2) });

  const add = (key: string, label: L10n, sur: Surcharge | undefined) => {
    if (!sur) return;
    const amount = r2((sur.fixed ?? 0) + (sur.perM2 ?? 0) * areaM2 + (core * (sur.pct ?? 0)) / 100);
    if (!amount) return;
    const detail = [sur.fixed ? `${sur.fixed} €` : '', sur.perM2 ? `${n1(areaM2)} m² × ${sur.perM2} €` : '', sur.pct ? `${sur.pct} %` : ''].filter(Boolean).join(' + ');
    lines.push({ key, label, detail, amount });
  };

  for (const field of s.fields) {
    const v = st.values[field.key];
    if (field.kind !== 'choice' || typeof v !== 'string') continue;
    const choice = field.choices.find((c) => c.id === v);
    if (!choice) continue;
    add(`${field.key}:${v}`, T(`${field.label.de}: ${choice.label.de}`, `${field.label.sq}: ${choice.label.sq}`, `${field.label.en}: ${choice.label.en}`), rule.options[`${field.key}:${v}`]);
  }
  if (s.id === 'guillotine') {
    const n = guillotinePanels(st.h);
    add(`panels:${n}`, T(`Sondersystem mit ${n} Glasflügeln`, `Sistem special me ${n} xhama`, `Special system with ${n} panels`), rule.options[`panels:${n}`]);
  }
  if (s.id === 'glassroof' && st.preview > 0) add('awning:on', T('Aufglasmarkise', 'Tendë mbi xham', 'Glass roof awning'), rule.options['awning:on']);

  if (st.values.led === true && (rule.ledFixed || rule.ledPerM)) {
    // light lines run around a roof, along the width of anything else
    const run = s.dims.d ? (2 * (st.w + Math.max(st.d, s.id === 'awning' && st.values.form === 'double-diff' ? awningD2(st) : 0))) / 100 : st.w / 100;
    lines.push({ key: 'led', label: T('LED-Beleuchtung', 'Ndriçim LED', 'LED lighting'), detail: `${rule.ledFixed} € + ${n1(run)} m × ${rule.ledPerM} €`, amount: r2(rule.ledFixed + rule.ledPerM * run) });
  }

  let material = r2(lines.reduce((sum, l) => sum + l.amount, 0));
  if (material < rule.min) {
    lines.push({ key: 'min', label: T('Mindestpreis', 'Çmimi minimal', 'Minimum price'), amount: r2(rule.min - material) });
    material = rule.min;
  }
  const installation = r2((material * f.installPct) / 100);
  if (installation) lines.push({ key: 'install', label: T('Montage', 'Montimi', 'Installation'), detail: `${f.installPct} %`, amount: installation });
  const total = Math.round((material + installation) / 10) * 10;
  return { lines, material, installation, total, areaM2 };
}

/** The price a visitor sees on the storefront: the same formula, rounded to €100 ("guide price"). */
export const guidePrice = (f: PriceFormula, s: SystemDef, st: Sized) => Math.round(priceOf(f, s, st).total / 100) * 100;
