// Staff logins: one password per team member (scrypt-hashed), sessions in an http-only cookie.
// The person's name, e-mail, role and whether they are active come from the team list (Settings → Staff),
// so deactivating someone there signs them out everywhere at once.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Staff } from '../src/lib/types';
import type { SessionUser } from '../src/lib/sync/schema';
import type { Store } from './store';

const SESSION_DAYS = 30;
export const COOKIE = 'tersun_sid';
export const MIN_PASSWORD = 8;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize('NFKC'), salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [alg, n, r, p, salt, hash] = stored.split('$');
  if (alg !== 'scrypt') return false;
  const want = Buffer.from(hash, 'base64');
  const got = scryptSync(password.normalize('NFKC'), Buffer.from(salt, 'base64'), want.length, { N: Number(n), r: Number(r), p: Number(p) });
  return got.length === want.length && timingSafeEqual(got, want);
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export class Auth {
  constructor(private store: Store) {}

  private staff(): Staff[] {
    return (this.store.value('staff') as Staff[]) ?? [];
  }

  private toUser(s: Staff): SessionUser {
    return { id: s.id, name: s.name, email: s.email, role: s.role };
  }

  findByEmail(email: string): Staff | undefined {
    const e = email.trim().toLowerCase();
    return this.staff().find((s) => s.email?.trim().toLowerCase() === e);
  }

  hasLogin(staffId: string): boolean {
    return !!this.store.sql.prepare(`SELECT 1 FROM logins WHERE staff_id = ?`).get(staffId);
  }

  logins(): { staffId: string; updatedAt: string }[] {
    return (this.store.sql.prepare(`SELECT staff_id, updated_at FROM logins`).all() as { staff_id: string; updated_at: string }[]).map((r) => ({ staffId: r.staff_id, updatedAt: r.updated_at }));
  }

  get anyLogin(): boolean {
    return !!this.store.sql.prepare(`SELECT 1 FROM logins LIMIT 1`).get();
  }

  setPassword(staffId: string, password: string) {
    this.store.sql
      .prepare(`INSERT INTO logins (staff_id, hash, updated_at) VALUES (?, ?, ?) ON CONFLICT (staff_id) DO UPDATE SET hash = excluded.hash, updated_at = excluded.updated_at`)
      .run(staffId, hashPassword(password), new Date().toISOString());
  }

  /** Remove someone's login and sign them out on every device. */
  revoke(staffId: string) {
    this.store.sql.prepare(`DELETE FROM logins WHERE staff_id = ?`).run(staffId);
    this.endSessionsOf(staffId);
  }

  endSessionsOf(staffId: string, except?: string) {
    if (except) this.store.sql.prepare(`DELETE FROM sessions WHERE staff_id = ? AND token <> ?`).run(staffId, sha(except));
    else this.store.sql.prepare(`DELETE FROM sessions WHERE staff_id = ?`).run(staffId);
  }

  /** Check e-mail + password; returns the person or null. Always takes about the same time. */
  check(email: string, password: string): Staff | null {
    const s = this.findByEmail(email);
    const row = s ? (this.store.sql.prepare(`SELECT hash FROM logins WHERE staff_id = ?`).get(s.id) as { hash: string } | undefined) : undefined;
    // compare against a dummy hash when there is no such login, so timing tells nothing
    const ok = verifyPassword(password, row?.hash ?? DUMMY);
    return ok && row && s && s.active ? s : null;
  }

  startSession(staffId: string): { token: string; maxAge: number } {
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    const maxAge = SESSION_DAYS * 86400;
    this.store.sql.prepare(`INSERT INTO sessions (token, staff_id, created_at, expires_at) VALUES (?, ?, ?, ?)`).run(sha(token), staffId, now, now + maxAge * 1000);
    this.store.sql.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(now);
    return { token, maxAge };
  }

  endSession(token: string) {
    this.store.sql.prepare(`DELETE FROM sessions WHERE token = ?`).run(sha(token));
  }

  /** The signed-in person for a session token (only while active in the team list and still holding a login). */
  user(token: string | undefined): SessionUser | null {
    if (!token) return null;
    const row = this.store.sql.prepare(`SELECT staff_id, expires_at FROM sessions WHERE token = ?`).get(sha(token)) as { staff_id: string; expires_at: number } | undefined;
    if (!row || row.expires_at < Date.now()) return null;
    const s = this.staff().find((x) => x.id === row.staff_id);
    if (!s || !s.active || !this.hasLogin(s.id)) return null;
    return this.toUser(s);
  }
}

const DUMMY = hashPassword(randomBytes(12).toString('hex'));

/** Simple in-memory limiter: at most `max` hits per `windowMs` per key. */
export class Limiter {
  private hits = new Map<string, number[]>();
  constructor(
    private max: number,
    private windowMs: number,
  ) {}

  hit(key: string): boolean {
    const now = Date.now();
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > 10000) for (const [k, v] of this.hits) if (!v.some((t) => now - t < this.windowMs)) this.hits.delete(k);
    return list.length <= this.max;
  }

  count(key: string): number {
    const now = Date.now();
    return (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs).length;
  }

  clear(key: string) {
    this.hits.delete(key);
  }
}
