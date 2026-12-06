// Talking to the TERSUN server. The server marks every page it serves (window.__TERSUN_SERVER__), so the same
// build runs as a demo on static hosting (data in the browser) and as the real system on the server.
import { href } from '@/lib/paths';

export const SERVER_MODE = typeof window !== 'undefined' && !!(window as { __TERSUN_SERVER__?: unknown }).__TERSUN_SERVER__;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/** JSON request to the server; throws ApiError (status 0 = no connection). */
export async function api<T>(path: string, init: { method?: string; body?: unknown; raw?: Blob; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(href(path), {
      method: init.method ?? (init.body !== undefined || init.raw ? 'POST' : 'GET'),
      credentials: 'same-origin',
      cache: 'no-cache',
      headers: {
        'x-tersun': '1',
        ...(init.raw ? { 'content-type': init.raw.type || 'application/octet-stream' } : init.body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: init.raw ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
      signal: init.signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ApiError(0, 'offline');
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON (proxy error page) */
  }
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string })?.error ?? `http${res.status}`);
  return data as T;
}
