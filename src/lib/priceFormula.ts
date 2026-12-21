// The price formula the 3D builder and the sales team calculate with. Management edits the rates in the CMS
// (Sales → Price formula); the storefront shows the same total as an indicative price, the sales configurator
// shows it line by line.
//
//   price = base + area × rate  (+ surcharges of the chosen options)  (+ LED)  → at least the minimum
//           + installation %
//
// The rates below are placeholders until TERSUN supplies its own price list.

/** What an option adds: a fixed amount, an amount per m² and / or a percentage of base + area. */
export interface Surcharge {
  fixed?: number;
  perM2?: number;
  pct?: number;
}

export interface SystemPriceRule {
  /** Fixed part: motor, control, structure that does not grow with the size (EUR, VAT included) */
  fixed: number;
  /** Per m² of covered area (roofs: width × depth, walls and screens: width × height) */
  perM2: number;
  /** The system is never offered below this */
  min: number;
  /** LED lighting: a fixed part (driver, control) plus an amount per running metre of light line */
  ledFixed: number;
  ledPerM: number;
  /** Surcharges by option, keyed "field:choice" as in the builder (e.g. "layout:double", "side:zip") */
  options: Record<string, Surcharge>;
}

export interface PriceFormula {
  /** keyed by the builder's system id */
  systems: Record<string, SystemPriceRule>;
  /** Installation, as a percentage of the material price */
  installPct: number;
  /** The largest discount (%) a sales agent may give on the calculated price without a manager's approval note */
  maxDiscountPct: number;
  /**
   * When an agent's offer needs management's approval before it goes to the client: only when a discount is above
   * the limit (agents close at the door with the formula price), or always.
   */
  agentApproval: 'overLimit' | 'always';
}

export const DEFAULT_PRICE_FORMULA: PriceFormula = {
  installPct: 12,
  maxDiscountPct: 5,
  agentApproval: 'overLimit',
  systems: {
    bioclimatic: {
      fixed: 1500,
      perM2: 345,
      min: 3900,
      ledFixed: 150,
      ledPerM: 20,
      options: {
        'layout:double': { fixed: 900 },
        'layout:modular': { fixed: 1800 },
        'layout:extend': { fixed: 900 },
        'mount:wall': { fixed: -700 },
        'side:zip': { perM2: 95 },
        'side:guillotine': { perM2: 260 },
        'side:slide': { perM2: 180 },
        'side:panel': { perM2: 140 },
      },
    },
    glassroof: {
      fixed: 900,
      perM2: 190,
      min: 1900,
      ledFixed: 150,
      ledPerM: 18,
      options: {
        'layout:free': { fixed: 600 },
        'layout:l-shape': { fixed: 900 },
        'layout:double': { fixed: 800 },
        'glass:milky': { perM2: 18 },
        'glass:tinted': { perM2: 22 },
        'awning:on': { fixed: 900, perM2: 85 },
      },
    },
    awning: { fixed: 800, perM2: 95, min: 1500, ledFixed: 150, ledPerM: 18, options: { 'form:double': { fixed: 600 }, 'form:double-diff': { fixed: 750 } } },
    guillotine: {
      fixed: 1400,
      perM2: 380,
      min: 2400,
      ledFixed: 0,
      ledPerM: 0,
      options: { 'glass:insulated': { perM2: 60 }, 'panels:4': { pct: 12 } },
    },
    slide: {
      fixed: 400,
      perM2: 150,
      min: 1200,
      ledFixed: 0,
      ledPerM: 0,
      options: { 'tracks:4': { pct: 12 }, 'tracks:5': { pct: 24 }, 'tracks:6': { pct: 36 }, 'tracks:8': { pct: 48 } },
    },
    zip: { fixed: 350, perM2: 95, min: 600, ledFixed: 0, ledPerM: 0, options: {} },
  },
};

/** The stored formula completed with the defaults (a system or option added later has rates right away). */
export function resolveFormula(stored?: Partial<PriceFormula> | null): PriceFormula {
  const d = DEFAULT_PRICE_FORMULA;
  const systems: Record<string, SystemPriceRule> = {};
  for (const id of Object.keys(d.systems)) {
    const s = stored?.systems?.[id];
    systems[id] = { ...d.systems[id], ...s, options: { ...d.systems[id].options, ...s?.options } };
  }
  return {
    installPct: stored?.installPct ?? d.installPct,
    maxDiscountPct: stored?.maxDiscountPct ?? d.maxDiscountPct,
    agentApproval: stored?.agentApproval === 'always' ? 'always' : d.agentApproval,
    systems,
  };
}
