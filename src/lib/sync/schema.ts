// What the TERSUN server stores and who may read / write it.
//
// The server keeps every list as separate records (one row per order, quote, product …), so two people
// editing different records at the same time never overwrite each other. A few small values (settings, the
// homepage) are stored whole. Shared by the server (enforcement) and the app (sync).
import { can, type Action, type Module } from '../permissions';
import type { RoleId } from '../types';

/** Lists stored record by record: Db array keys (+ the CRM layer of the customers screen). */
export const RECORD_KEYS = [
  'categories', 'products', 'orders', 'inquiries', 'coupons', 'pages', 'posts', 'projects', 'media',
  'collections', 'discounts', 'offers', 'placements', 'staff', 'services', 'bookings', 'segments', 'movements',
  'purchaseOrders', 'drafts', 'returns', 'quotes', 'menus', 'contentModels', 'audit',
  'crm.manual', 'crm.profiles',
] as const;

/** Values stored whole (record id "_"). */
export const WHOLE_KEYS = ['version', 'settings', 'home', 'homeDraft', 'homeHistory', 'seededAt', 'crm.merges', 'crm.dismissed', 'crm.seed'] as const;

export type RecordKey = (typeof RECORD_KEYS)[number];
export type WholeKey = (typeof WHOLE_KEYS)[number];
export type SyncKey = RecordKey | WholeKey;
export const SYNC_KEYS: SyncKey[] = [...RECORD_KEYS, ...WHOLE_KEYS];
export const WHOLE_ID = '_';

export const isRecordKey = (k: string): k is RecordKey => (RECORD_KEYS as readonly string[]).includes(k);
export const isSyncKey = (k: string): k is SyncKey => (SYNC_KEYS as readonly string[]).includes(k);

/** Field holding the record id (crm.manual uses `key`; crm.profiles is a map, its keys are the ids). */
export const idField = (k: RecordKey) => (k === 'crm.manual' ? 'key' : 'id');

type Grant = readonly [Module, Action?];
const OWNER_ONLY: Grant[] = [];
const CONTENT: Grant[] = [['content'], ['onlineStore']];
const CRM: Grant[] = [['customers'], ['contacts'], ['appointments'], ['quotes']];

/** Who may change a key: any of these module permissions (action default 'edit'). Owner may change everything. */
const WRITE: Record<SyncKey, Grant[]> = {
  version: OWNER_ONLY,
  seededAt: OWNER_ONLY,
  settings: [['settings'], ['onlineStore'], ['markets'], ['integrations'], ['quotes', 'publish']],
  categories: [['products'], ['collections']],
  // stock moves with orders, returns, purchasing and drafts
  products: [['products'], ['inventory'], ['purchasing'], ['orders'], ['returns'], ['drafts']],
  orders: [['orders'], ['drafts'], ['returns']],
  inquiries: [['contacts'], ['appointments'], ['customers'], ['quotes']],
  coupons: [['discounts']],
  pages: CONTENT,
  posts: CONTENT,
  projects: CONTENT,
  media: [...CONTENT, ['products'], ['collections'], ['offers']],
  home: CONTENT,
  homeDraft: CONTENT,
  homeHistory: CONTENT,
  menus: CONTENT,
  contentModels: CONTENT,
  collections: [['collections'], ['products']],
  discounts: [['discounts'], ['offers']],
  offers: [['offers'], ['discounts'], ['onlineStore']],
  placements: [['offers'], ['onlineStore'], ['content']],
  staff: [['staff'], ['settings']],
  services: [['appointments'], ['settings']],
  bookings: [['appointments'], ['contacts']],
  segments: [['segments'], ['customers']],
  purchaseOrders: [['purchasing']],
  drafts: [['drafts'], ['orders'], ['quotes']],
  returns: [['returns'], ['orders']],
  quotes: [['quotes'], ['contacts']],
  // logs: everybody signed in adds entries (see APPEND_ONLY)
  movements: [],
  audit: [],
  'crm.manual': CRM,
  'crm.profiles': CRM,
  'crm.merges': CRM,
  'crm.dismissed': CRM,
  'crm.seed': CRM,
};

/** Logs every signed-in person adds to; only the owner changes or removes entries. */
export const APPEND_ONLY: SyncKey[] = ['movements', 'audit'];

/** Who may read a key (besides the public keys everyone sees). */
const READ: Partial<Record<SyncKey, Grant[]>> = {
  orders: [['orders', 'view'], ['drafts', 'view'], ['returns', 'view'], ['customers', 'view'], ['analytics', 'view']],
  inquiries: [['contacts', 'view'], ['appointments', 'view'], ['customers', 'view'], ['quotes', 'view']],
  segments: [['segments', 'view'], ['customers', 'view'], ['discounts', 'view'], ['offers', 'view']],
  movements: [['inventory', 'view'], ['products', 'view'], ['purchasing', 'view']],
  purchaseOrders: [['purchasing', 'view'], ['inventory', 'view']],
  drafts: [['drafts', 'view'], ['orders', 'view'], ['quotes', 'view']],
  returns: [['returns', 'view'], ['orders', 'view']],
  quotes: [['quotes', 'view'], ['contacts', 'view']],
  audit: [['settings', 'view'], ['staff', 'view']],
  homeHistory: CONTENT.map(([m]) => [m, 'view'] as const),
  'crm.manual': CRM.map(([m]) => [m, 'view'] as const),
  'crm.profiles': CRM.map(([m]) => [m, 'view'] as const),
  'crm.merges': CRM.map(([m]) => [m, 'view'] as const),
  'crm.dismissed': CRM.map(([m]) => [m, 'view'] as const),
};

export function canWriteKey(role: RoleId, k: SyncKey): boolean {
  if (role === 'owner') return true;
  if (APPEND_ONLY.includes(k)) return true;
  return WRITE[k].some(([m, a]) => can(role, m, a ?? 'edit'));
}

export function canReadKey(role: RoleId, k: SyncKey): boolean {
  if (role === 'owner') return true;
  const grants = READ[k];
  return !grants || grants.some(([m, a]) => can(role, m, a ?? 'view'));
}

/** Keys the public storefront receives (redacted, see the server). Everything else needs a login. */
export const PUBLIC_KEYS: SyncKey[] = [
  'version', 'settings', 'categories', 'products', 'coupons', 'pages', 'posts', 'projects', 'media', 'home', 'seededAt',
  'collections', 'discounts', 'offers', 'placements', 'staff', 'services', 'bookings', 'menus', 'contentModels',
];

/** Lists whose records carry a running `number` (SC-1001, Q-2026-034 …) the server keeps unique. */
export const NUMBERED: SyncKey[] = ['orders', 'quotes', 'drafts', 'purchaseOrders', 'returns'];

/* ------------------------------------------------------------------ */
/* Wire format                                                         */
/* ------------------------------------------------------------------ */

/** One record as the server sends it. `x` = deleted. */
export interface WireRecord {
  k: SyncKey;
  id: string;
  p: number;
  d?: unknown;
  x?: 1;
}

export interface PullResponse {
  seq: number;
  records: WireRecord[];
  /** Keys this login may not read: the app empties them and never sends them. */
  hidden: SyncKey[];
  /** true when `records` is the complete data (first sync) */
  full: boolean;
}

/** Changes of one key: records added/changed, removed, and the app's order of the list (when it changed). */
export interface KeyChange {
  k: SyncKey;
  up?: { id: string; d: unknown }[];
  del?: string[];
  order?: string[];
}

export interface PushResponse {
  seq: number;
  /** Keys the server refused (no permission): the app reloads them. */
  rejected: SyncKey[];
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: RoleId;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Fast 53-bit string hash (cyrb53), base 36. */
export function hashString(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + ':' + str.length.toString(36);
}

export const hashValue = (v: unknown) => hashString(JSON.stringify(v ?? null));

/**
 * Positions for a list in the order `order`, keeping as many known positions as possible (longest increasing
 * run) and placing new or moved records between their neighbours. `tight` = the gap ran out: renumber.
 */
export function planPositions(order: string[], known: Map<string, number>): { pos: Map<string, number>; tight: boolean } {
  // longest strictly increasing subsequence of known positions, in `order`
  const idx: number[] = [];
  for (let i = 0; i < order.length; i++) if (known.has(order[i])) idx.push(i);
  const vals = idx.map((i) => known.get(order[i])!);
  const tails: number[] = [];
  const prev: number[] = new Array(vals.length).fill(-1);
  for (let j = 0; j < vals.length; j++) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (vals[tails[mid]] < vals[j]) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) prev[j] = tails[lo - 1];
    tails[lo] = j;
  }
  const keep = new Set<string>();
  for (let j = tails.length ? tails[tails.length - 1] : -1; j >= 0; j = prev[j]) keep.add(order[idx[j]]);

  const nextKept: number[] = new Array(order.length + 1).fill(Infinity);
  for (let i = order.length - 1; i >= 0; i--) nextKept[i] = keep.has(order[i]) ? known.get(order[i])! : nextKept[i + 1];

  const pos = new Map<string, number>();
  let tight = false;
  let last = -Infinity;
  for (let i = 0; i < order.length; i++) {
    const id = order[i];
    if (keep.has(id)) {
      last = known.get(id)!;
      continue;
    }
    const hi = nextKept[i + 1];
    const p = last === -Infinity && hi === Infinity ? 0 : last === -Infinity ? hi - 1 : hi === Infinity ? last + 1 : (last + hi) / 2;
    if (!(p > last && p < hi) || hi - last < 1e-9) tight = true;
    pos.set(id, p);
    last = p;
  }
  return { pos, tight };
}
