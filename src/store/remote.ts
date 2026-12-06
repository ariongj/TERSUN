// Keeps this device and the TERSUN server in step (server mode only).
//
// - Every change in the CMS is sent as the records that changed (one order, one quote …), not the whole data.
// - Changes by others arrive live (server events) and are merged record by record.
// - Offline (an iPad on the road), changes wait on the device and go out when the connection is back.
// - Pictures taken or uploaded in the CMS are stored as files on the server, not inside the data.
import { create } from 'zustand';
import { toast } from 'sonner';
import { useDb } from './db';
import { useUi } from './ui';
import { useCustomerStore } from '@/admin/components/customers/store';
import { DB_VERSION } from '@/data/seed';
import type { Db } from '@/lib/types';
import { href } from '@/lib/paths';
import { api, ApiError } from '@/lib/sync/api';
import {
  SYNC_KEYS, WHOLE_ID, hashValue, idField, isRecordKey, planPositions,
  type KeyChange, type PullResponse, type PushResponse, type RecordKey, type SessionUser, type SyncKey, type WireRecord,
} from '@/lib/sync/schema';

/* ------------------------------------------------------------------ */
/* Status (top bar indicator, first-load screen)                       */
/* ------------------------------------------------------------------ */

export interface SyncStatus {
  /** off: demo / signed out · loading: first download on this device · ready */
  phase: 'off' | 'loading' | 'ready';
  /** ok · syncing · offline (no connection, changes wait) · error */
  net: 'ok' | 'syncing' | 'offline' | 'error';
  /** changes on this device not yet on the server */
  pending: number;
  /** last successful exchange */
  at: number | null;
}

export const useSync = create<SyncStatus>(() => ({ phase: 'off', net: 'ok', pending: 0, at: null }));

/* ------------------------------------------------------------------ */
/* Reading / writing the app's stores by sync key                      */
/* ------------------------------------------------------------------ */

const CRM: Partial<Record<SyncKey, 'manual' | 'profiles' | 'merges' | 'dismissed' | 'seed'>> = {
  'crm.manual': 'manual', 'crm.profiles': 'profiles', 'crm.merges': 'merges', 'crm.dismissed': 'dismissed', 'crm.seed': 'seed',
};

function read(k: SyncKey): unknown {
  const f = CRM[k];
  return f ? useCustomerStore.getState()[f] : (useDb.getState() as unknown as Record<string, unknown>)[k];
}

let applying = false;

function writeMany(patch: Map<SyncKey, unknown>) {
  if (!patch.size) return;
  const db: Record<string, unknown> = {};
  const crm: Record<string, unknown> = {};
  for (const [k, v] of patch) {
    const f = CRM[k];
    if (f) crm[f] = v;
    else db[k] = v;
  }
  applying = true;
  try {
    if (Object.keys(db).length) useDb.setState(db as Partial<Db>);
    if (Object.keys(crm).length) useCustomerStore.setState(crm);
  } finally {
    applying = false;
  }
}

function entriesOf(k: RecordKey, v: unknown): [string, unknown][] {
  if (k === 'crm.profiles') return Object.entries((v as Record<string, unknown>) ?? {});
  const f = idField(k);
  return ((v as Record<string, unknown>[]) ?? []).map((x) => [String(x?.[f]), x]);
}

function valueOf(k: RecordKey, entries: [string, unknown][]): unknown {
  return k === 'crm.profiles' ? Object.fromEntries(entries) : entries.map((e) => e[1]);
}

/** What a hidden key (no permission to read it) holds on this device. */
function emptyOf(k: SyncKey): unknown {
  if (k === 'crm.merges' || k === 'crm.profiles') return {};
  if (k === 'crm.seed') return read(k);
  if (k === 'homeDraft') return null;
  return [];
}

const hashes = new WeakMap<object, string>();
function h(v: unknown): string {
  if (!v || typeof v !== 'object') return hashValue(v);
  let x = hashes.get(v);
  if (!x) {
    x = hashValue(v);
    hashes.set(v, x);
  }
  return x;
}

/* ------------------------------------------------------------------ */
/* What this device knows the server has                               */
/* ------------------------------------------------------------------ */

interface Meta {
  v: number;
  user: string;
  seq: number;
  /** key → record id → hash of the record as the server has it */
  base: Record<string, Record<string, string>>;
  /** key → record id → position in the list */
  pos: Record<string, Record<string, number>>;
  hidden: SyncKey[];
}

const META = 'tersun-sync';
let meta: Meta | null = null;

function loadMeta(): Meta | null {
  try {
    const raw = localStorage.getItem(META);
    return raw ? (JSON.parse(raw) as Meta) : null;
  } catch {
    return null;
  }
}

function saveMeta() {
  if (!meta) return;
  try {
    localStorage.setItem(META, JSON.stringify(meta));
  } catch {
    /* full: the next full download rebuilds it */
  }
}

/* ------------------------------------------------------------------ */
/* Collecting this device's changes                                    */
/* ------------------------------------------------------------------ */

function collect(): KeyChange[] {
  if (!meta) return [];
  const out: KeyChange[] = [];
  for (const k of SYNC_KEYS) {
    if (meta.hidden.includes(k)) continue;
    const v = read(k);
    const base = meta.base[k] ?? {};
    if (!isRecordKey(k)) {
      if (v === undefined) continue;
      if (h(v) !== base[WHOLE_ID]) out.push({ k, up: [{ id: WHOLE_ID, d: v }] });
      continue;
    }
    const up: { id: string; d: unknown }[] = [];
    const seen: string[] = [];
    const ids = new Set<string>();
    let added = false;
    let lastPos = -Infinity;
    let moved = false;
    const pos = meta.pos[k] ?? {};
    for (const [id, d] of entriesOf(k, v)) {
      if (!id || id === 'undefined' || ids.has(id)) continue;
      ids.add(id);
      seen.push(id);
      const bh = base[id];
      if (h(d) !== bh) {
        up.push({ id, d });
        if (!bh) added = true;
      }
      const p = pos[id];
      if (p !== undefined) {
        if (p < lastPos) moved = true;
        lastPos = p;
      }
    }
    const del = Object.keys(base).filter((id) => !ids.has(id));
    const order = k !== 'crm.profiles' && (added || moved) ? seen : undefined;
    if (up.length || del.length || order) out.push({ k, up, del, ...(order ? { order } : {}) });
  }
  return out;
}

const countOf = (changes: KeyChange[]) => changes.reduce((n, c) => n + (c.up?.length ?? 0) + (c.del?.length ?? 0) + (c.order && !c.up?.length && !c.del?.length ? 1 : 0), 0);

/* ------------------------------------------------------------------ */
/* Pictures inside the data → files on the server                      */
/* ------------------------------------------------------------------ */

const isInline = (s: unknown): s is string => typeof s === 'string' && s.startsWith('data:') && s.length > 2048;

function findInline(v: unknown, out: Set<string>) {
  if (isInline(v)) out.add(v);
  else if (Array.isArray(v)) v.forEach((x) => findInline(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => findInline(x, out));
}

function replaceInline(v: unknown, map: Map<string, string>): unknown {
  if (typeof v === 'string') return map.get(v) ?? v;
  if (Array.isArray(v)) {
    const next = v.map((x) => replaceInline(x, map));
    return next.some((x, i) => x !== v[i]) ? next : v;
  }
  if (v && typeof v === 'object') {
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [key, x] of Object.entries(v)) {
      const y = replaceInline(x, map);
      if (y !== x) changed = true;
      next[key] = y;
    }
    return changed ? next : v;
  }
  return v;
}

/** Upload inline pictures of changed records; returns true when the data was rewritten. */
async function uploadInline(changes: KeyChange[]): Promise<boolean> {
  const found = new Set<string>();
  for (const c of changes) for (const r of c.up ?? []) findInline(r.d, found);
  if (!found.size) return false;
  const map = new Map<string, string>();
  for (const dataUrl of found) {
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const { url } = await api<{ url: string }>('/api/files', { raw: blob });
      map.set(dataUrl, url);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 0 || err.status === 401)) throw err;
      // unsupported type / too large: stays inline
    }
  }
  if (!map.size) return false;
  const patch = new Map<SyncKey, unknown>();
  for (const c of changes) {
    const v = read(c.k);
    const next = replaceInline(v, map);
    if (next !== v) patch.set(c.k, next);
  }
  writeMany(patch);
  return patch.size > 0;
}

/* ------------------------------------------------------------------ */
/* Exchange                                                            */
/* ------------------------------------------------------------------ */

async function push() {
  if (!meta) return;
  let changes = collect();
  if (!changes.length) return;
  if (await uploadInline(changes)) changes = collect();
  const res = await api<PushResponse>('/api/sync', { body: { changes } });
  for (const c of changes) {
    if (res.rejected.includes(c.k)) continue;
    const b = (meta.base[c.k] ??= {});
    for (const r of c.up ?? []) b[isRecordKey(c.k) ? r.id : WHOLE_ID] = h(r.d);
    for (const id of c.del ?? []) delete b[id];
  }
  if (res.rejected.length) {
    toast.error(T().rejected);
    await pull(true, res.rejected);
  }
}

function sortByPos(entries: [string, unknown][], pos: Record<string, number>): [string, unknown][] {
  const known = new Map<string, number>();
  for (const [id] of entries) if (pos[id] !== undefined) known.set(id, pos[id]);
  const local = new Map(planPositions(entries.map(([id]) => id), known).pos);
  const at = (id: string) => known.get(id) ?? local.get(id) ?? 0;
  return entries.map((e, i) => [e, i] as const).sort((a, b) => at(a[0][0]) - at(b[0][0]) || a[1] - b[1]).map(([e]) => e);
}

async function pull(full = false, only?: SyncKey[]) {
  if (!meta) return;
  const res = await api<PullResponse & { user?: SessionUser }>(`/api/sync?since=${full ? 0 : meta.seq}`);
  if (res.user) {
    const ui = useUi.getState();
    if (ui.adminUser?.role !== res.user.role || ui.adminUser?.name !== res.user.name || ui.adminUser?.email !== res.user.email) useUi.setState({ adminUser: res.user, adminRole: res.user.role });
  }
  const patch = new Map<SyncKey, unknown>();
  const keep = (k: SyncKey) => !only || only.includes(k);

  meta.hidden = res.hidden;
  for (const k of res.hidden) {
    if (!keep(k)) continue;
    patch.set(k, emptyOf(k));
    delete meta.base[k];
    delete meta.pos[k];
  }

  const byKey = new Map<SyncKey, WireRecord[]>();
  for (const r of res.records) {
    if (!keep(r.k) || res.hidden.includes(r.k)) continue;
    const list = byKey.get(r.k);
    if (list) list.push(r);
    else byKey.set(r.k, [r]);
  }

  if (res.full) {
    for (const k of SYNC_KEYS) {
      if (!keep(k) || res.hidden.includes(k)) continue;
      const recs = byKey.get(k) ?? [];
      if (!isRecordKey(k)) {
        const r = recs.find((x) => !x.x);
        if (r) {
          patch.set(k, r.d);
          meta.base[k] = { [WHOLE_ID]: h(r.d) };
        } else meta.base[k] = {}; // not on the server yet: this device's value goes up
        continue;
      }
      const live = recs.filter((r) => !r.x).sort((a, b) => a.p - b.p);
      meta.pos[k] = Object.fromEntries(live.map((r) => [r.id, r.p]));
      meta.base[k] = Object.fromEntries(live.map((r) => [r.id, h(r.d)]));
      patch.set(k, valueOf(k, live.map((r) => [r.id, r.d])));
    }
  } else {
    for (const [k, recs] of byKey) {
      if (!isRecordKey(k)) {
        const r = recs[recs.length - 1];
        const base = (meta.base[k] ??= {});
        if (r.x || h(read(k)) !== base[WHOLE_ID]) continue; // changed here too: this device's value goes up next
        patch.set(k, r.d);
        base[WHOLE_ID] = h(r.d);
        continue;
      }
      const base = (meta.base[k] ??= {});
      const pos = (meta.pos[k] ??= {});
      const map = new Map(entriesOf(k, read(k)));
      let changed = false;
      for (const r of recs) {
        const cur = map.get(r.id);
        const pending = cur !== undefined ? h(cur) !== base[r.id] : base[r.id] !== undefined;
        if (r.x) {
          if (!pending) {
            if (map.delete(r.id)) changed = true;
            delete base[r.id];
          }
          delete pos[r.id];
          continue;
        }
        if (pos[r.id] !== r.p) {
          pos[r.id] = r.p;
          changed = true;
        }
        if (pending) continue; // edited here as well: this device's version goes up next
        map.set(r.id, r.d);
        base[r.id] = h(r.d);
        changed = true;
      }
      if (changed) patch.set(k, valueOf(k, sortByPos([...map], pos)));
    }
  }
  writeMany(patch);
  if (!only) meta.seq = res.seq;
}

/* ------------------------------------------------------------------ */
/* Loop                                                                */
/* ------------------------------------------------------------------ */

let running = false;
let again = false;
let timer: number | undefined;
let stopped = true;
let retry = 2000;
const cleanups: (() => void)[] = [];

function kick(delay = 700) {
  if (stopped) return;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void cycle(), delay);
}

async function cycle() {
  if (stopped || !meta) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  again = false;
  useSync.setState({ net: 'syncing' });
  try {
    const first = meta.seq === 0;
    if (!first) await push();
    await pull(first);
    if (first) {
      again = true; // values the server does not have yet go up now
      useSync.setState({ phase: 'ready' });
    }
    retry = 2000;
    useSync.setState({ net: 'ok', at: Date.now() });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      running = false;
      void signOutHere(T().expired);
      return;
    }
    useSync.setState({ net: err instanceof ApiError && err.status === 0 ? 'offline' : 'error' });
    if (!(err instanceof ApiError)) console.error('[sync]', err);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void cycle(), retry);
    retry = Math.min(retry * 2, 60000);
  } finally {
    running = false;
    saveMeta();
    useSync.setState({ pending: countOf(collect()) });
    if (again && !stopped) kick(250);
  }
}

/** Start keeping this device in step with the server for the signed-in person. */
export function startSync(user: SessionUser) {
  if (!stopped) return;
  stopped = false;
  meta = loadMeta();
  if (!meta || meta.user !== user.id || meta.v !== DB_VERSION) meta = { v: DB_VERSION, user: user.id, seq: 0, base: {}, pos: {}, hidden: [] };
  useSync.setState({ phase: meta.seq === 0 ? 'loading' : 'ready', pending: 0 });

  const onLocal = () => {
    if (!applying && useSync.getState().phase === 'ready') kick();
  };
  cleanups.push(useDb.subscribe(onLocal), useCustomerStore.subscribe(onLocal));
  const wake = () => kick(100);
  const onVisible = () => document.visibilityState === 'visible' && wake();
  window.addEventListener('online', wake);
  window.addEventListener('focus', wake);
  document.addEventListener('visibilitychange', onVisible);
  cleanups.push(() => {
    window.removeEventListener('online', wake);
    window.removeEventListener('focus', wake);
    document.removeEventListener('visibilitychange', onVisible);
  });
  // live: the server says when something changed; a slow poll covers proxies that cut the stream
  if (typeof EventSource !== 'undefined') {
    const es = new EventSource(href('/api/events'));
    es.onmessage = (e) => {
      if (meta && Number(e.data) > meta.seq) kick(150);
    };
    cleanups.push(() => es.close());
  }
  const poll = window.setInterval(() => kick(0), 45000);
  cleanups.push(() => window.clearInterval(poll));
  void cycle();
}

/** Try now (button "Try again", pull-to-refresh). */
export function syncNow() {
  kick(0);
}

export function stopSync() {
  stopped = true;
  window.clearTimeout(timer);
  while (cleanups.length) cleanups.pop()!();
  useSync.setState({ phase: 'off', net: 'ok', pending: 0 });
}

/** Send what is waiting now (before signing out, setting a password for someone just added …). */
export async function flushSync(): Promise<boolean> {
  if (stopped || !meta) return true;
  while (running) await new Promise((r) => setTimeout(r, 100));
  await cycle();
  return useSync.getState().net === 'ok' && countOf(collect()) === 0;
}

/** Sign out on this device: the company's data does not stay on it. */
export async function signOutHere(message?: string) {
  stopSync();
  try {
    await api('/api/logout', { body: {} });
  } catch {
    /* offline: the session ends on the server when it expires */
  }
  try {
    for (const k of [META, 'tersun-db', 'tersun-customers']) localStorage.removeItem(k);
    localStorage.removeItem('tersun-mode');
    if (message) sessionStorage.setItem('tersun-signout', message);
  } catch {
    /* ignore */
  }
  useUi.getState().logout();
  window.location.assign(href('/admin/login'));
}

/* ------------------------------------------------------------------ */
/* Visitors (not signed in): the public catalogue and content          */
/* ------------------------------------------------------------------ */

const PRIVATE: (keyof Db)[] = ['orders', 'inquiries', 'segments', 'movements', 'purchaseOrders', 'drafts', 'returns', 'quotes', 'audit', 'homeHistory'];

export async function loadPublic() {
  const res = await fetch(href('/api/public'), { credentials: 'same-origin', cache: 'no-cache' });
  if (!res.ok) return;
  const { data } = (await res.json()) as { seq: number; data: Partial<Db> };
  const patch: Record<string, unknown> = { ...data };
  let first = true;
  try {
    first = localStorage.getItem('tersun-mode') !== 'server';
    localStorage.setItem('tersun-mode', 'server');
  } catch {
    /* ignore */
  }
  // the first time on this device: no demo orders / customers from the static demo stay around
  if (first) {
    for (const k of PRIVATE) patch[k] = [];
    patch.homeDraft = null;
  }
  useDb.setState(patch as Partial<Db>);
}

/* ------------------------------------------------------------------ */
/* Texts                                                               */
/* ------------------------------------------------------------------ */

const TEXT = {
  sq: { rejected: 'Disa ndryshime nuk u ruajtën: nuk keni leje për to.', expired: 'Sesioni mbaroi — hyni përsëri.' },
  de: { rejected: 'Einige Änderungen wurden nicht gespeichert: dafür fehlt die Berechtigung.', expired: 'Sitzung abgelaufen — bitte erneut anmelden.' },
  en: { rejected: 'Some changes were not saved: you do not have permission for them.', expired: 'Session ended — please sign in again.' },
};
const T = () => TEXT[useUi.getState().adminLang] ?? TEXT.sq;
