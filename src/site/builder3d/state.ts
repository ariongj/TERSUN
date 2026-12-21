// A builder configuration and its short code ("450.350.260.0.0.35.0001"): what the address bar, a shared link and
// a configured offer line store.
import { FABRIC_COLORS, FRAME_COLORS, dimsOf, fitSize, type SystemDef } from './systems';
import { referenceConfig } from './pricing';

export type State = {
  w: number;
  d: number;
  h: number;
  color: string;
  fabric: string;
  preview: number;
  values: Record<string, string | boolean>;
};

export function initialState(s: SystemDef): State {
  return { ...referenceConfig(s), color: FRAME_COLORS[0].id, fabric: FABRIC_COLORS[0].id };
}

/** The starting point when the builder opens for a catalogue product: its layout / mount and size preselected. */
export function variantState(s: SystemDef, productId: string | null): State {
  const st = initialState(s);
  const v = s.variants.find((x) => x.productId === productId);
  if (v?.values) Object.assign(st.values, v.values);
  if (v?.dims) Object.assign(st, v.dims);
  return fitSize(s, st);
}

/** The configuration an address stands for: its code, else the product it was opened for, else the defaults. */
export const startState = (s: SystemDef, code: string | null, productId: string | null) => decodeState(s, code) ?? variantState(s, productId);

/** Pack a configuration into a short URL value, e.g. "450.350.260.0.0.35.0001" (sizes, colours, slider, options). */
export function encodeState(s: SystemDef, st: State) {
  const opts = s.fields
    .map((f) =>
      f.kind === 'toggle'
        ? st.values[f.key] ? 1 : 0
        : f.kind === 'range'
          ? Math.min(9, Math.max(0, Math.round(((Number(st.values[f.key]) || f.range[2]) - f.range[0]) / f.step)))
          : Math.max(0, f.choices.findIndex((c) => c.id === st.values[f.key])),
    )
    .join('');
  const ci = Math.max(0, FRAME_COLORS.findIndex((c) => c.id === st.color)), fi = Math.max(0, FABRIC_COLORS.findIndex((c) => c.id === st.fabric));
  return [st.w, st.d, st.h, ci, fi, st.preview, opts || 'x'].join('.');
}

/** Read a packed configuration back; anything out of range falls back to the system's defaults. */
export function decodeState(s: SystemDef, code: string | null): State | null {
  if (!code) return null;
  const p = code.split('.');
  if (p.length !== 7) return null;
  const base = initialState(s);
  // an empty field keeps the default (Number('') would be 0); values land on the slider's steps
  const snap = (v: string, [min, max]: [number, number, number], fallback: number, step = 10) => {
    const n = v.trim() === '' ? NaN : Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, min + Math.round((n - min) / step) * step)) : fallback;
  };
  const values = { ...base.values };
  // a code from before the system had its current options keeps the defaults rather than misreading them
  if (p[6].length === s.fields.length) s.fields.forEach((f, i) => {
    const d = Number(p[6][i]);
    if (!Number.isInteger(d)) return;
    if (f.kind === 'toggle') {
      if (d === 0 || d === 1) values[f.key] = d === 1;
    } else if (f.kind === 'range') {
      const v = f.range[0] + d * f.step;
      if (v <= f.range[1]) values[f.key] = String(v);
    } else if (f.choices[d]) values[f.key] = f.choices[d].id;
  });
  const r = dimsOf(s, values);
  return {
    w: snap(p[0], r.w, base.w),
    d: r.d ? snap(p[1], r.d, base.d) : 0,
    h: snap(p[2], r.h, base.h),
    color: FRAME_COLORS[Number(p[3])]?.id ?? base.color,
    fabric: FABRIC_COLORS[Number(p[4])]?.id ?? base.fabric,
    preview: snap(p[5], [s.preview.min, s.preview.max, 0], base.preview, 1),
    values,
  };
}
