// The server's data: one SQLite file, one row per record (order, quote, product …) plus a few whole values.
// Every change gets a new sequence number, so each device asks only for what changed since it last looked.
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { can } from '../src/lib/permissions';
import type { Db, RoleId } from '../src/lib/types';
import {
  APPEND_ONLY, NUMBERED, PUBLIC_KEYS, RECORD_KEYS, SYNC_KEYS, WHOLE_ID, WHOLE_KEYS, canReadKey, canWriteKey, idField, isRecordKey, isSyncKey, planPositions,
  type KeyChange, type RecordKey, type SessionUser, type SyncKey,
} from '../src/lib/sync/schema';

interface Entry {
  pos: number;
  data: unknown;
  json: string;
}

export interface Actor {
  user: SessionUser | null;
  /** Server-side changes (storefront orders, seeding) skip the permission checks. */
  system?: boolean;
}

/** Offers of other agents stay hidden from agents (as in the app: only management sees every offer). */
export const seesAllQuotes = (role: RoleId) => can(role, 'quotes', 'publish') || !can(role, 'quotes', 'edit');

export class Store {
  readonly sql: DatabaseSync;
  private recs = new Map<SyncKey, Map<string, Entry>>();
  private cache = new Map<SyncKey, unknown>();
  seq = 0;
  private listeners = new Set<(seq: number) => void>();
  private st: Record<'upsert' | 'del' | 'pull' | 'full', StatementSync>;

  constructor(readonly dir: string) {
    mkdirSync(dir, { recursive: true });
    this.sql = new DatabaseSync(join(dir, 'tersun.db'));
    this.sql.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      CREATE TABLE IF NOT EXISTS records (
        k TEXT NOT NULL, id TEXT NOT NULL, seq INTEGER NOT NULL, pos REAL NOT NULL DEFAULT 0,
        deleted INTEGER NOT NULL DEFAULT 0, data TEXT, PRIMARY KEY (k, id)
      );
      CREATE INDEX IF NOT EXISTS records_seq ON records (seq);
      CREATE TABLE IF NOT EXISTS logins (staff_id TEXT PRIMARY KEY, hash TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, staff_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
    `);
    this.st = {
      upsert: this.sql.prepare(
        `INSERT INTO records (k, id, seq, pos, deleted, data) VALUES (?, ?, ?, ?, 0, ?)
         ON CONFLICT (k, id) DO UPDATE SET seq = excluded.seq, pos = excluded.pos, deleted = 0, data = excluded.data`,
      ),
      del: this.sql.prepare(`UPDATE records SET deleted = 1, data = NULL, seq = ? WHERE k = ? AND id = ?`),
      pull: this.sql.prepare(`SELECT k, id, seq, pos, deleted, data FROM records WHERE seq > ? ORDER BY seq`),
      full: this.sql.prepare(`SELECT k, id, seq, pos, deleted, data FROM records WHERE deleted = 0 ORDER BY seq`),
    };
    for (const k of SYNC_KEYS) this.recs.set(k, new Map());
    this.load();
  }

  get empty() {
    return [...this.recs.values()].every((m) => m.size === 0);
  }

  private load() {
    const rows = this.sql.prepare(`SELECT k, id, seq, pos, deleted, data FROM records`).all() as { k: string; id: string; seq: number; pos: number; deleted: number; data: string | null }[];
    for (const r of rows) {
      this.seq = Math.max(this.seq, r.seq);
      if (r.deleted || r.data == null || !isSyncKey(r.k)) continue;
      this.recs.get(r.k)!.set(r.id, { pos: r.pos, data: JSON.parse(r.data), json: r.data });
    }
  }

  onChange(fn: (seq: number) => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /* ---------------- values ---------------- */

  /** Current value of a key as the app holds it (array / map / whole value). Cached; objects are shared. */
  value(k: SyncKey): unknown {
    if (this.cache.has(k)) return this.cache.get(k);
    const m = this.recs.get(k)!;
    let v: unknown;
    if (!isRecordKey(k)) v = m.get(WHOLE_ID)?.data ?? null;
    else if (k === 'crm.profiles') v = Object.fromEntries([...m].map(([id, e]) => [id, e.data]));
    else v = [...m.values()].sort((a, b) => a.pos - b.pos).map((e) => e.data);
    this.cache.set(k, v);
    return v;
  }

  /** The shop data in the shape of the app's store. */
  db(): Db {
    const out: Record<string, unknown> = {};
    for (const k of SYNC_KEYS) if (!k.startsWith('crm.')) out[k] = this.value(k);
    return out as unknown as Db;
  }

  /* ---------------- changes ---------------- */

  /**
   * Apply changes in one transaction. Keys the actor may not change are skipped and reported back.
   * Returns the keys that were refused.
   */
  apply(changes: KeyChange[], actor: Actor): SyncKey[] {
    const rejected = new Set<SyncKey>();
    const before = this.seq;
    this.sql.exec('BEGIN');
    try {
      for (const c of changes) {
        if (!isSyncKey(c.k)) continue;
        if (!actor.system && !this.allowed(c, actor.user!)) {
          rejected.add(c.k);
          continue;
        }
        this.applyKey(c, actor);
      }
      this.sql.exec('COMMIT');
    } catch (err) {
      this.sql.exec('ROLLBACK');
      // reload memory from disk: the transaction did not happen
      for (const k of SYNC_KEYS) this.recs.set(k, new Map());
      this.cache.clear();
      this.seq = 0;
      this.load();
      throw err;
    }
    if (this.seq !== before) for (const fn of this.listeners) fn(this.seq);
    return [...rejected];
  }

  private allowed(c: KeyChange, user: SessionUser): boolean {
    if (!canWriteKey(user.role, c.k)) return false;
    if (c.k === 'quotes' && !seesAllQuotes(user.role)) {
      const m = this.recs.get('quotes')!;
      const own = (id: string) => {
        const cur = m.get(id)?.data as { owner?: string } | undefined;
        return !cur || cur.owner === user.id;
      };
      if ((c.up ?? []).some((r) => !own(r.id) || (r.d as { owner?: string })?.owner !== user.id)) return false;
      if ((c.del ?? []).some((id) => !own(id))) return false;
    }
    return true;
  }

  private write(k: SyncKey, id: string, e: Entry) {
    this.st.upsert.run(k, id, ++this.seq, e.pos, e.json);
  }

  private applyKey(c: KeyChange, actor: Actor) {
    const k = c.k;
    const m = this.recs.get(k)!;
    const dirty = new Set<string>();
    const ownerOnlyLog = APPEND_ONLY.includes(k) && !actor.system && actor.user?.role !== 'owner';

    for (const id of c.del ?? []) {
      if (ownerOnlyLog || !m.has(id)) continue;
      m.delete(id);
      this.st.del.run(++this.seq, k, id);
      this.cache.delete(k);
    }

    for (const r of c.up ?? []) {
      if (typeof r.id !== 'string' || !r.id || r.d === undefined) continue;
      const id = isRecordKey(k) ? r.id : WHOLE_ID;
      const cur = m.get(id);
      if (ownerOnlyLog && cur) continue;
      let d: unknown = r.d;
      if (!cur && NUMBERED.includes(k)) d = this.uniqueNumber(m, d);
      const json = JSON.stringify(d);
      if (cur && cur.json === json) continue;
      m.set(id, { pos: cur?.pos ?? NaN, data: d, json });
      dirty.add(id);
    }

    if (isRecordKey(k)) {
      // positions: the app's order of the list; records missing from it keep theirs, new ones go to the end
      const known = new Map<string, number>();
      for (const [id, e] of m) if (Number.isFinite(e.pos)) known.set(id, e.pos);
      const order = (c.order ?? []).filter((id) => m.has(id));
      const listed = new Set(order);
      for (const [id, e] of m) if (!Number.isFinite(e.pos) && !listed.has(id)) order.push(id);
      if (order.length) {
        const { pos, tight } = planPositions(order, known);
        for (const [id, p] of pos) {
          const e = m.get(id)!;
          if (e.pos !== p) {
            e.pos = p;
            dirty.add(id);
          }
        }
        if (tight) {
          [...m.entries()].sort((a, b) => a[1].pos - b[1].pos).forEach(([id, e], i) => {
            if (e.pos !== i) {
              e.pos = i;
              dirty.add(id);
            }
          });
        }
      }
    } else {
      const e = m.get(WHOLE_ID);
      if (e && !Number.isFinite(e.pos)) e.pos = 0;
    }

    for (const id of dirty) this.write(k, id, m.get(id)!);
    if (dirty.size) this.cache.delete(k);
  }

  /** A new record whose number is already taken (two people created one at once) gets the next free number. */
  private uniqueNumber(m: Map<string, Entry>, d: unknown): unknown {
    const num = (d as { number?: unknown })?.number;
    if (typeof num !== 'string') return d;
    const taken = [...m.values()].some((e) => (e.data as { number?: string })?.number === num);
    if (!taken) return d;
    const match = /^(.*?)(\d+)$/.exec(num);
    if (!match) return d;
    const [, prefix, digits] = match;
    let max = 0;
    for (const e of m.values()) {
      const n = (e.data as { number?: string })?.number;
      if (typeof n === 'string' && n.startsWith(prefix)) max = Math.max(max, Number(n.slice(prefix.length)) || 0);
    }
    return { ...(d as object), number: prefix + String(max + 1).padStart(digits.length, '0') };
  }

  /** Changes between two versions of the shop data (by object identity, then content). */
  static diff(before: Partial<Db>, after: Partial<Db>): KeyChange[] {
    const out: KeyChange[] = [];
    for (const k of SYNC_KEYS) {
      if (k.startsWith('crm.')) continue;
      const a = (before as Record<string, unknown>)[k];
      const b = (after as Record<string, unknown>)[k];
      if (a === b || b === undefined) continue;
      if (!isRecordKey(k)) {
        out.push({ k, up: [{ id: WHOLE_ID, d: b }] });
        continue;
      }
      const field = idField(k as RecordKey);
      const prev = new Map(((a as Record<string, unknown>[]) ?? []).map((x) => [String(x[field]), x]));
      const next = (b as Record<string, unknown>[]) ?? [];
      const ids = new Set<string>();
      const up: { id: string; d: unknown }[] = [];
      for (const x of next) {
        const id = String(x[field]);
        ids.add(id);
        if (prev.get(id) !== x) up.push({ id, d: x });
      }
      const del = [...prev.keys()].filter((id) => !ids.has(id));
      out.push({ k, up, del, order: next.map((x) => String(x[field])) });
    }
    return out;
  }

  /* ---------------- reading ---------------- */

  /** Records changed after `since` (all records when 0) that this login may read. */
  pull(since: number, user: SessionUser): string {
    const hidden = SYNC_KEYS.filter((k) => !canReadKey(user.role, k));
    const hide = new Set<string>(hidden);
    const ownQuotes = !seesAllQuotes(user.role);
    const rows = (since > 0 ? this.st.pull.all(since) : this.st.full.all()) as { k: string; id: string; seq: number; pos: number; deleted: number; data: string | null }[];
    const parts: string[] = [];
    for (const r of rows) {
      if (hide.has(r.k) || !isSyncKey(r.k)) continue;
      if (ownQuotes && r.k === 'quotes' && !r.deleted) {
        const owner = (this.recs.get('quotes')!.get(r.id)?.data as { owner?: string } | undefined)?.owner;
        if (owner !== user.id) continue;
      }
      const head = `{"k":${JSON.stringify(r.k)},"id":${JSON.stringify(r.id)},"p":${Number.isFinite(r.pos) ? r.pos : 0}`;
      parts.push(r.deleted || r.data == null ? `${head},"x":1}` : `${head},"d":${r.data}}`);
    }
    return `{"seq":${this.seq},"full":${since <= 0},"hidden":${JSON.stringify(hidden)},"records":[${parts.join(',')}]}`;
  }

  private publicCache: { seq: number; body: string } | null = null;

  /** What the storefront needs: catalogue, content, settings — without costs, staff contacts or customer data. */
  publicSnapshot(): { seq: number; body: string } {
    if (this.publicCache?.seq === this.seq) return this.publicCache;
    const out: Record<string, unknown> = {};
    for (const k of PUBLIC_KEYS) {
      const v = this.value(k);
      if (k === 'products') out[k] = (v as Record<string, unknown>[]).map(({ cost: _c, incoming: _i, barcode: _b, ...p }) => p);
      else if (k === 'staff') out[k] = (v as Record<string, unknown>[]).map((s) => ({ id: s.id, name: s.name, role: s.role, color: s.color, active: s.active, title: s.title, email: '' }));
      else if (k === 'bookings')
        out[k] = (v as Record<string, unknown>[])
          .filter((b) => b.status !== 'cancelled')
          .map((b) => ({ id: b.id, serviceId: b.serviceId, staffId: b.staffId, start: b.start, durationMin: b.durationMin, status: b.status, location: b.location, createdAt: b.createdAt, customerName: '', phone: '' }));
      else out[k] = v;
    }
    this.publicCache = { seq: this.seq, body: JSON.stringify({ seq: this.seq, data: out }) };
    return this.publicCache;
  }

  /* ---------------- meta & backups ---------------- */

  getMeta(key: string): string | null {
    const row = this.sql.prepare(`SELECT value FROM meta WHERE key = ?`).get(key) as { value: string } | undefined;
    return row?.value ?? null;
  }

  setMeta(key: string, value: string) {
    this.sql.prepare(`INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value`).run(key, value);
  }

  /** Copy of the database into data/backups (one per day, the last `keep` kept). */
  backup(keep = 14): string {
    const dir = join(this.dir, 'backups');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `tersun-${new Date().toISOString().slice(0, 10)}.db`);
    if (existsSync(file)) rmSync(file);
    this.sql.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
    const old = readdirSync(dir).filter((f) => /^tersun-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().slice(0, -keep);
    for (const f of old) rmSync(join(dir, f));
    return file;
  }

  close() {
    this.sql.close();
  }
}

export { RECORD_KEYS, WHOLE_KEYS };
