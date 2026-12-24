// TERSUN server: the website, the CMS and its data on your own machine. No outside services.
//
//   node server.mjs                      start (PORT 3000, data in ./data)
//   node server.mjs password <e-mail>    set / reset a team member's password (asks for it)
//   node server.mjs backup               write a backup copy of the database now
//
// Environment: PORT, HOST, DATA_DIR, STATIC_DIR, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, TRUST_PROXY=1 (behind
// nginx / Caddy: read the visitor's address and https from X-Forwarded-*).
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync, constants as zlib } from 'node:zlib';
import { createInterface } from 'node:readline';
import { useDb, type InquiryInput, type PlaceOrderInput } from '../src/store/db';
import { cartKey } from '../src/store/ui';
import { createSeed, DB_VERSION } from '../src/data/seed';
import { renewFaq, renewPages, renewPosts } from '../src/data/upgrade';
import { newsletter, webOrder, webRequest } from '../src/lib/webActions';
import type { CmsPage, HomeSection, Lang, Post, Staff } from '../src/lib/types';
import { canWriteKey, WHOLE_ID, type KeyChange, type SessionUser } from '../src/lib/sync/schema';
import { Auth, COOKIE, Limiter, MIN_PASSWORD } from './auth';
import { Store } from './store';

const here = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '0.0.0.0';
const DATA_DIR = resolve(process.env.DATA_DIR ?? 'data');
const STATIC_DIR = resolve(process.env.STATIC_DIR ?? join(here, '..', 'dist'));
const FILES_DIR = join(DATA_DIR, 'files');
const TRUST_PROXY = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';

const store = new Store(DATA_DIR);
const auth = new Auth(store);
mkdirSync(FILES_DIR, { recursive: true });

/* ------------------------------------------------------------------ */
/* First start                                                         */
/* ------------------------------------------------------------------ */

function firstStart() {
  if (store.empty) {
    // start from the demo catalogue and content (the team edits / clears it in the CMS)
    const seed = createSeed();
    // a real shop: no "demo shop — orders are simulated" banner
    store.apply(Store.diff({}, { ...seed, settings: { ...seed.settings, demoBanner: false } }), { user: null, system: true });
    console.log('[tersun] new database, started from the demo catalogue');
  }
  const stored = Number(store.value('version'));
  if (stored !== DB_VERSION) {
    // the data is the company's: never replaced. Only the version mark moves on, and the demo texts that nobody
    // has edited get their longer version.
    const was = { posts: (store.value('posts') as Post[]) ?? [], pages: (store.value('pages') as CmsPage[]) ?? [], home: store.value('home') as HomeSection[] };
    const now = { posts: renewPosts(was.posts), pages: renewPages(was.pages), home: renewFaq(was.home) };
    store.apply(Store.diff(was, now), { user: null, system: true });
    store.apply([{ k: 'version', up: [{ id: WHOLE_ID, d: DB_VERSION }] }], { user: null, system: true });
  }

  if (!auth.anyLogin) {
    const staff = (store.value('staff') as Staff[]) ?? [];
    let owner = staff.find((s) => s.role === 'owner' && s.active) ?? staff.find((s) => s.role === 'owner');
    const email = process.env.ADMIN_EMAIL?.trim();
    const name = process.env.ADMIN_NAME?.trim();
    if (!owner) {
      owner = { id: 'st-owner', name: name || 'Owner', email: email || 'admin@tersun.com', role: 'owner', color: '#1a1a1a', active: true };
      store.apply([{ k: 'staff', up: [{ id: owner.id, d: owner }], order: [owner.id, ...staff.map((s) => s.id)] }], { user: null, system: true });
    } else if ((email && email !== owner.email) || (name && name !== owner.name) || !owner.active) {
      owner = { ...owner, ...(email ? { email } : {}), ...(name ? { name } : {}), active: true };
      store.apply([{ k: 'staff', up: [{ id: owner.id, d: owner }] }], { user: null, system: true });
    }
    const password = process.env.ADMIN_PASSWORD || randomBytes(9).toString('base64url');
    auth.setPassword(owner.id, password);
    const note = `TERSUN — first login\n\nAddress:  /admin\nE-mail:   ${owner.email}\nPassword: ${process.env.ADMIN_PASSWORD ? '(the ADMIN_PASSWORD you set)' : password}\n\nChange it after signing in (avatar menu → Change password), then delete this file.\n`;
    writeFileSync(join(DATA_DIR, 'FIRST-LOGIN.txt'), note, { mode: 0o600 });
    console.log(`[tersun] owner login created: ${owner.email}${process.env.ADMIN_PASSWORD ? '' : ` / ${password}`} (also in ${join(DATA_DIR, 'FIRST-LOGIN.txt')})`);
  }
}

/* ------------------------------------------------------------------ */
/* HTTP helpers                                                        */
/* ------------------------------------------------------------------ */

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

function clientIp(req: IncomingMessage) {
  const fwd = TRUST_PROXY ? String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() : '';
  return fwd || req.socket.remoteAddress || '?';
}

const isHttps = (req: IncomingMessage) => (TRUST_PROXY && String(req.headers['x-forwarded-proto'] ?? '').startsWith('https')) || (req.socket as { encrypted?: boolean }).encrypted === true;

function cookies(req: IncomingMessage): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function setCookie(res: ServerResponse, req: IncomingMessage, value: string, maxAge: number) {
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`);
}

function send(res: ServerResponse, status: number, body: string | Buffer, type = 'application/json; charset=utf-8', headers: Record<string, string> = {}) {
  res.writeHead(status, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), ...headers });
  res.end(body);
}

const json = (res: ServerResponse, status: number, data: unknown) => send(res, status, JSON.stringify(data), undefined, { 'Cache-Control': 'no-store' });

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const len = Number(req.headers['content-length'] ?? 0);
  if (len > limit) throw new HttpError(413, 'tooLarge');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new HttpError(413, 'tooLarge');
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

async function readJson<T>(req: IncomingMessage, limit = 1e6): Promise<T> {
  try {
    return JSON.parse((await readBody(req, limit)).toString('utf8')) as T;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'badJson');
  }
}

/* ------------------------------------------------------------------ */
/* Input checks for the public endpoints                               */
/* ------------------------------------------------------------------ */

const str = (v: unknown, max = 500): string => (typeof v === 'string' ? v.slice(0, max) : '');
const optStr = (v: unknown, max = 500): string | undefined => (typeof v === 'string' && v.trim() ? v.slice(0, max) : undefined);
const LANGS: Lang[] = ['sq', 'de', 'en'];
const lang = (v: unknown): Lang => (LANGS.includes(v as Lang) ? (v as Lang) : 'sq');

function inquiryInput(v: unknown): InquiryInput {
  const o = (v ?? {}) as Record<string, unknown>;
  const type = o.type === 'measurement' || o.type === 'quote' ? o.type : 'contact';
  const name = str(o.name, 120).trim();
  const phone = str(o.phone, 40).trim();
  const email = optStr(o.email, 160);
  if (!name || (!phone && !email)) throw new HttpError(400, 'missingFields');
  return {
    type,
    name,
    phone,
    email,
    city: optStr(o.city, 80),
    service: optStr(o.service, 120),
    productId: optStr(o.productId, 80),
    message: str(o.message, 4000).trim() || '—',
    preferredDate: optStr(o.preferredDate, 10),
    company: optStr(o.company, 160),
  };
}

function orderInput(v: unknown): PlaceOrderInput {
  const o = (v ?? {}) as Record<string, unknown>;
  const c = (o.customer ?? {}) as Record<string, unknown>;
  const customer = {
    firstName: str(c.firstName, 80).trim(),
    lastName: str(c.lastName, 80).trim(),
    email: str(c.email, 160).trim(),
    phone: str(c.phone, 40).trim(),
    city: str(c.city, 80).trim(),
    address: str(c.address, 300).trim(),
    ...(optStr(c.company, 160) ? { company: optStr(c.company, 160) } : {}),
    ...(optStr(c.pib, 40) ? { pib: optStr(c.pib, 40) } : {}),
    ...(optStr(c.note, 2000) ? { note: optStr(c.note, 2000) } : {}),
  };
  if (!customer.firstName || !customer.phone) throw new HttpError(400, 'missingFields');
  const items = (Array.isArray(o.items) ? o.items : []).slice(0, 100).map((x) => {
    const i = (x ?? {}) as Record<string, unknown>;
    const options = Object.fromEntries(Object.entries((i.options ?? {}) as Record<string, unknown>).slice(0, 30).map(([k, val]) => [str(k, 60), str(val, 200)]));
    const qty = Math.max(1, Math.min(100000, Math.floor(Number(i.qty) || 1)));
    const productId = str(i.productId, 80);
    const installation = i.installation === true;
    return { key: cartKey(productId, options, installation), productId, qty, options, installation };
  });
  if (!items.length) throw new HttpError(400, 'emptyCart');
  const codes = (Array.isArray(o.codes) ? o.codes : []).slice(0, 10).map((x) => str(x, 40)).filter(Boolean);
  return {
    customer,
    items,
    delivery: o.delivery === 'pickup' ? 'pickup' : 'delivery',
    payment: o.payment === 'bank' || o.payment === 'card' ? o.payment : 'cod',
    codes,
    lang: lang(o.lang),
  };
}

/** Run storefront logic on the server's data and store what it changed. */
function runAction<T>(fn: (get: typeof useDb.getState) => T): T {
  const before = store.db();
  useDb.setState(before);
  const result = fn(useDb.getState);
  store.apply(Store.diff(before, useDb.getState()), { user: null, system: true });
  return result;
}

/* ------------------------------------------------------------------ */
/* Live updates (Server-Sent Events)                                   */
/* ------------------------------------------------------------------ */

const streams = new Set<ServerResponse>();
store.onChange((seq) => {
  for (const res of streams) res.write(`data: ${seq}\n\n`);
});
setInterval(() => {
  for (const res of streams) res.write(`: ping\n\n`);
}, 25000).unref();

/* ------------------------------------------------------------------ */
/* Files (pictures, PDFs) uploaded from the CMS                        */
/* ------------------------------------------------------------------ */

const FILE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/svg+xml': '.svg', 'image/avif': '.avif',
  'video/mp4': '.mp4', 'video/webm': '.webm', 'application/pdf': '.pdf',
};

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf', '.glb': 'model/gltf-binary',
};

/* ------------------------------------------------------------------ */
/* Static site                                                         */
/* ------------------------------------------------------------------ */

const MARK = '<script>window.__TERSUN_SERVER__=1</script>';
const COMPRESSIBLE = /^(text\/|application\/(json|javascript|xml|manifest)|image\/svg)/;
const compressed = new Map<string, { mtime: number; br: Buffer; gz: Buffer; raw: Buffer }>();

function staticFile(urlPath: string): string | null {
  let p: string;
  try {
    p = decodeURIComponent(urlPath.split('?')[0]);
  } catch {
    return null;
  }
  const full = normalize(join(STATIC_DIR, p));
  if (full !== STATIC_DIR && !full.startsWith(STATIC_DIR + sep)) return null;
  if (existsSync(full)) {
    const st = statSync(full);
    if (st.isFile()) return full;
    if (st.isDirectory() && existsSync(join(full, 'index.html'))) return join(full, 'index.html');
  }
  return null;
}

function serveFile(req: IncomingMessage, res: ServerResponse, file: string, status = 200) {
  const ext = extname(file).toLowerCase();
  const type = MIME[ext] ?? 'application/octet-stream';
  const st = statSync(file);
  const isHtml = ext === '.html';
  const immutable = file.includes(`${sep}assets${sep}`) || file.startsWith(FILES_DIR);
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Cache-Control': isHtml ? 'no-cache' : immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
  };
  if (isHtml) {
    headers['X-Frame-Options'] = 'SAMEORIGIN';
    headers['Referrer-Policy'] = 'strict-origin-when-cross-origin';
  }
  const enc = String(req.headers['accept-encoding'] ?? '');
  if (COMPRESSIBLE.test(type) && st.size > 1024 && st.size < 20e6) {
    let c = compressed.get(file);
    if (!c || c.mtime !== st.mtimeMs) {
      let raw = readFileSync(file);
      if (isHtml) raw = Buffer.from(raw.toString('utf8').replace('</head>', `${MARK}</head>`));
      c = { mtime: st.mtimeMs, raw, br: brotliCompressSync(raw, { params: { [zlib.BROTLI_PARAM_QUALITY]: 9 } }), gz: gzipSync(raw, { level: 9 }) };
      compressed.set(file, c);
    }
    const body = enc.includes('br') ? c.br : enc.includes('gzip') ? c.gz : c.raw;
    if (body !== c.raw) headers['Content-Encoding'] = enc.includes('br') ? 'br' : 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    res.writeHead(status, { ...headers, 'Content-Length': String(body.length) });
    res.end(req.method === 'HEAD' ? undefined : body);
    return;
  }
  if (isHtml) {
    const body = Buffer.from(readFileSync(file, 'utf8').replace('</head>', `${MARK}</head>`));
    res.writeHead(status, { ...headers, 'Content-Length': String(body.length) });
    res.end(req.method === 'HEAD' ? undefined : body);
    return;
  }
  // ranges for videos
  const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
    if (start > end || start >= st.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${st.size}` });
      return res.end();
    }
    res.writeHead(206, { ...headers, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': String(end - start + 1) });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(status, { ...headers, 'Accept-Ranges': 'bytes', 'Content-Length': String(st.size) });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

const loginLimit = new Limiter(10, 15 * 60_000);
const publicLimit = new Limiter(20, 60_000);

function userOf(req: IncomingMessage): SessionUser | null {
  return auth.user(cookies(req)[COOKIE]);
}

function needUser(req: IncomingMessage): SessionUser {
  const u = userOf(req);
  if (!u) throw new HttpError(401, 'signedOut');
  return u;
}

async function api(req: IncomingMessage, res: ServerResponse, path: string, query: URLSearchParams) {
  const method = req.method ?? 'GET';
  // writes only from this site's own pages (a custom header other sites cannot send without permission)
  if (method !== 'GET' && method !== 'HEAD' && req.headers['x-tersun'] !== '1') throw new HttpError(403, 'badOrigin');

  if (path === '/api/health') return json(res, 200, { ok: true, seq: store.seq, version: DB_VERSION });

  /* ---------- session ---------- */
  if (path === '/api/me' && method === 'GET') {
    const u = userOf(req);
    return u ? json(res, 200, { user: u }) : json(res, 401, { error: 'signedOut' });
  }
  if (path === '/api/login' && method === 'POST') {
    const ip = clientIp(req);
    const body = await readJson<{ email?: string; password?: string }>(req, 10_000);
    const email = str(body.email, 160).trim().toLowerCase();
    if (loginLimit.count(ip) >= 10 || loginLimit.count(email) >= 10) throw new HttpError(429, 'tooMany');
    const s = auth.check(email, str(body.password, 200));
    if (!s) {
      loginLimit.hit(ip);
      loginLimit.hit(email);
      throw new HttpError(401, 'wrongPassword');
    }
    loginLimit.clear(email);
    const { token, maxAge } = auth.startSession(s.id);
    setCookie(res, req, token, maxAge);
    return json(res, 200, { user: auth.user(token) });
  }
  if (path === '/api/logout' && method === 'POST') {
    const token = cookies(req)[COOKIE];
    if (token) auth.endSession(token);
    setCookie(res, req, '', 0);
    return json(res, 200, { ok: true });
  }
  if (path === '/api/password' && method === 'POST') {
    const u = needUser(req);
    const body = await readJson<{ current?: string; next?: string }>(req, 10_000);
    if (!auth.check(u.email, str(body.current, 200))) throw new HttpError(400, 'wrongPassword');
    const next = str(body.next, 200);
    if (next.length < MIN_PASSWORD) throw new HttpError(400, 'shortPassword');
    auth.setPassword(u.id, next);
    auth.endSessionsOf(u.id, cookies(req)[COOKIE]);
    return json(res, 200, { ok: true });
  }

  /* ---------- team logins (Settings → Staff) ---------- */
  if (path === '/api/team/logins' && method === 'GET') {
    const u = needUser(req);
    if (!canWriteKey(u.role, 'staff')) throw new HttpError(403, 'forbidden');
    return json(res, 200, { logins: auth.logins() });
  }
  if (path === '/api/team/password' && method === 'POST') {
    const u = needUser(req);
    if (!canWriteKey(u.role, 'staff')) throw new HttpError(403, 'forbidden');
    const body = await readJson<{ staffId?: string; password?: string }>(req, 10_000);
    const target = ((store.value('staff') as Staff[]) ?? []).find((s) => s.id === body.staffId);
    if (!target) throw new HttpError(404, 'unknownStaff');
    if (target.role === 'owner' && u.role !== 'owner') throw new HttpError(403, 'forbidden');
    if (!target.email?.includes('@')) throw new HttpError(400, 'noEmail');
    const clash = ((store.value('staff') as Staff[]) ?? []).find((s) => s.id !== target.id && s.email?.trim().toLowerCase() === target.email.trim().toLowerCase());
    if (clash) throw new HttpError(400, 'emailTaken');
    const password = str(body.password, 200);
    if (password.length < MIN_PASSWORD) throw new HttpError(400, 'shortPassword');
    auth.setPassword(target.id, password);
    if (target.id !== u.id) auth.endSessionsOf(target.id);
    return json(res, 200, { ok: true });
  }
  if (path === '/api/team/revoke' && method === 'POST') {
    const u = needUser(req);
    if (!canWriteKey(u.role, 'staff')) throw new HttpError(403, 'forbidden');
    const body = await readJson<{ staffId?: string }>(req, 10_000);
    if (body.staffId === u.id) throw new HttpError(400, 'notYourself');
    const target = ((store.value('staff') as Staff[]) ?? []).find((s) => s.id === body.staffId);
    if (target?.role === 'owner' && u.role !== 'owner') throw new HttpError(403, 'forbidden');
    auth.revoke(str(body.staffId, 80));
    return json(res, 200, { ok: true });
  }

  /* ---------- sync ---------- */
  if (path === '/api/sync' && method === 'GET') {
    const u = needUser(req);
    const since = Math.max(0, Number(query.get('since')) || 0);
    const body = store.pull(since, u);
    return send(res, 200, body.replace(/^\{/, `{"user":${JSON.stringify(u)},`), undefined, { 'Cache-Control': 'no-store' });
  }
  if (path === '/api/sync' && method === 'POST') {
    const u = needUser(req);
    const body = await readJson<{ changes?: KeyChange[] }>(req, 40e6);
    const changes = Array.isArray(body.changes) ? body.changes : [];
    const rejected = store.apply(changes, { user: u });
    if (rejected.length) console.warn(`[tersun] ${u.email} (${u.role}) may not change: ${rejected.join(', ')}`);
    return json(res, 200, { seq: store.seq, rejected });
  }
  if (path === '/api/events' && method === 'GET') {
    needUser(req);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write(`retry: 5000\ndata: ${store.seq}\n\n`);
    streams.add(res);
    req.on('close', () => streams.delete(res));
    return;
  }
  if (path === '/api/files' && method === 'POST') {
    needUser(req);
    const type = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    const ext = FILE_TYPES[type];
    if (!ext) throw new HttpError(415, 'fileType');
    const buf = await readBody(req, 60e6);
    const name = createHash('sha256').update(buf).digest('hex').slice(0, 40) + ext;
    const file = join(FILES_DIR, name);
    if (!existsSync(file)) writeFileSync(file, buf);
    return json(res, 200, { url: `/api/files/${name}` });
  }
  if (path.startsWith('/api/files/') && (method === 'GET' || method === 'HEAD')) {
    const name = path.slice('/api/files/'.length);
    if (!/^[a-f0-9]{40}\.[a-z0-9]+$/.test(name) || !existsSync(join(FILES_DIR, name))) throw new HttpError(404, 'notFound');
    return serveFile(req, res, join(FILES_DIR, name));
  }

  /* ---------- storefront ---------- */
  if (path === '/api/public' && method === 'GET') {
    const snap = store.publicSnapshot();
    const etag = `"${snap.seq}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': 'no-cache' });
      return res.end();
    }
    const enc = String(req.headers['accept-encoding'] ?? '');
    const raw = Buffer.from(snap.body);
    const gz = enc.includes('gzip');
    return send(res, 200, gz ? gzipSync(raw) : raw, undefined, { ETag: etag, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding', ...(gz ? { 'Content-Encoding': 'gzip' } : {}) });
  }
  if (path.startsWith('/api/public/') && method === 'POST') {
    if (!publicLimit.hit(clientIp(req))) throw new HttpError(429, 'tooMany');
    const body = await readJson<Record<string, unknown>>(req, 100_000);
    if (path === '/api/public/order') {
      const input = orderInput(body);
      const order = runAction((get) => {
        const o = webOrder(get, input);
        if (!o.items.length) throw new HttpError(400, 'emptyCart');
        // no card terminal is connected: a "card" order waits for payment like any other
        if (o.payment.status === 'paid') get().updateOrder(o.id, { payment: { ...o.payment, status: 'pending' } });
        return get().orders.find((x) => x.id === o.id)!;
      });
      return json(res, 200, { order });
    }
    if (path === '/api/public/request') {
      const input = { inquiry: inquiryInput(body.inquiry), day: optStr(body.day, 10) };
      return json(res, 200, runAction((get) => webRequest(get, input)));
    }
    if (path === '/api/public/newsletter') {
      const email = str(body.email, 160).trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, 'badEmail');
      runAction((get) => newsletter(get, email, lang(body.lang)));
      return json(res, 200, { ok: true });
    }
  }
  throw new HttpError(404, 'notFound');
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://x');
  const path = url.pathname;
  try {
    if (path.startsWith('/api/')) return await api(req, res, path, url.searchParams);
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method');
    const file = staticFile(path);
    if (file) return serveFile(req, res, file);
    // app routes (/admin/…, /produkt/…) → the app shell; missing files → 404
    if (extname(path)) throw new HttpError(404, 'notFound');
    const shell = join(STATIC_DIR, 'index.html');
    if (!existsSync(shell)) return send(res, 503, 'The site is not built yet: run "npm run build" first.', 'text/plain; charset=utf-8');
    return serveFile(req, res, shell);
  } catch (err) {
    if (res.headersSent) return res.end();
    if (err instanceof HttpError) return json(res, err.status, { error: err.code });
    console.error('[tersun]', req.method, path, err);
    return json(res, 500, { error: 'server' });
  }
}

/* ------------------------------------------------------------------ */
/* Start / commands                                                    */
/* ------------------------------------------------------------------ */

async function ask(question: string, hidden = false): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (hidden) (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => process.stdout.write(s.includes(question) ? s : '');
  const answer = await new Promise<string>((r) => rl.question(question, r));
  rl.close();
  if (hidden) process.stdout.write('\n');
  return answer;
}

async function main() {
  const [cmd, arg] = process.argv.slice(2);
  firstStart();

  if (cmd === 'password') {
    const s = arg ? auth.findByEmail(arg) : undefined;
    if (!s) {
      console.error(`No team member with e-mail "${arg ?? ''}". Add them in the CMS (Settings → Staff) first.`);
      process.exit(1);
    }
    const pw = process.env.NEW_PASSWORD || (await ask(`New password for ${s.name} <${s.email}>: `, true));
    if (pw.length < MIN_PASSWORD) {
      console.error(`At least ${MIN_PASSWORD} characters.`);
      process.exit(1);
    }
    auth.setPassword(s.id, pw);
    auth.endSessionsOf(s.id);
    if (!s.active) store.apply([{ k: 'staff', up: [{ id: s.id, d: { ...s, active: true } }] }], { user: null, system: true });
    console.log(`Password set for ${s.email}.`);
    store.close();
    return;
  }
  if (cmd === 'backup') {
    console.log(`Backup written: ${store.backup()}`);
    store.close();
    return;
  }

  store.backup();
  setInterval(() => {
    try {
      store.backup();
    } catch (err) {
      console.error('[tersun] backup failed', err);
    }
  }, 24 * 3600_000).unref();

  const server = createServer((req, res) => void handle(req, res));
  server.keepAliveTimeout = 65_000;
  server.listen(PORT, HOST, () => {
    console.log(`[tersun] running on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}  (data: ${DATA_DIR}, site: ${STATIC_DIR})`);
    if (!existsSync(join(STATIC_DIR, 'index.html'))) console.warn('[tersun] the site is not built yet: run "npm run build"');
  });
  const stop = () => {
    console.log('[tersun] stopping');
    for (const r of streams) r.end();
    server.close(() => {
      store.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

void main();
