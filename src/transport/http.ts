import { PetkitApiError, PetkitTransportError } from './errors.js';
import { tzOffsetHours } from './crypto.js';

export interface HttpResponse {
  status: number;
  body: unknown;
}
export interface HttpLike {
  request(opts: {
    method: 'GET' | 'POST';
    url: string;
    headers: Record<string, string>;
    body?: string;
  }): Promise<HttpResponse>;
}

/** Default HTTP implementation backed by the global `fetch`. */
export function createFetchHttp(): HttpLike {
  return {
    async request({ method, url, headers, body }) {
      const res = await fetch(url, { method, headers, body });
      const text = await res.text();
      let parsed: unknown = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = text;
      }
      return { status: res.status, body: parsed };
    },
  };
}

// Client identity constants transcribed verbatim from pypetkitapi const.py (§2 of the spec).
const API_VERSION = '13.2.1';
export const BASE_HEADERS: Record<string, string> = {
  Accept: '*/*',
  'Accept-Language': 'en-US;q=1, it-US;q=0.9',
  'Accept-Encoding': 'gzip, deflate',
  'Content-Type': 'application/x-www-form-urlencoded',
  'User-Agent': 'okhttp/3.14.9',
  'X-Img-Version': '1',
  'X-Locale': 'en-US',
  'X-Client': 'android(16.1;23127PN0CG)',
  'X-Hour': '24',
  'X-Api-Version': API_VERSION,
};

export interface PetkitHttpOptions {
  /** Fully-qualified base URL ending in `/` (passport or a region gateway). */
  baseUrl: string;
  /** Session token placed in `X-Session` / `F-Session`. Absent for pre-login calls. */
  session?: string;
  /** IANA timezone for the `X-TimezoneId` / `X-Timezone` headers. */
  timezone?: string;
}

/** Encode a flat object as `application/x-www-form-urlencoded`. */
export function encodeForm(fields: Record<string, unknown>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== null) p.set(k, String(v));
  }
  return p.toString();
}

export class PetkitHttp {
  private session?: string;
  constructor(
    private readonly http: HttpLike,
    private readonly opts: PetkitHttpOptions,
  ) {
    this.session = opts.session;
  }

  setSession(token: string): void {
    this.session = token;
  }
  get baseUrl(): string {
    return this.opts.baseUrl;
  }

  private headers(): Record<string, string> {
    const tz = this.opts.timezone ?? 'Europe/Berlin';
    const h: Record<string, string> = {
      ...BASE_HEADERS,
      'X-TimezoneId': tz,
      'X-Timezone': tzOffsetHours(tz),
    };
    if (this.session) {
      h['X-Session'] = this.session;
      h['F-Session'] = this.session;
    }
    return h;
  }

  private buildUrl(path: string, params?: Record<string, unknown>): string {
    const base = this.opts.baseUrl.endsWith('/') ? this.opts.baseUrl : `${this.opts.baseUrl}/`;
    const url = new URL(path.replace(/^\//, ''), base);
    for (const [k, v] of Object.entries(params ?? {})) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
    return url.toString();
  }

  /**
   * Perform a request and unwrap PetKit's response envelope.
   * Success responses carry a top-level `result`; errors carry `{ error: { code, msg } }`.
   * Non-JSON bodies (m3u8, AES keys) are returned as-is.
   */
  async call(
    method: 'GET' | 'POST',
    path: string,
    init: { params?: Record<string, unknown>; form?: Record<string, unknown> } = {},
  ): Promise<unknown> {
    const url = this.buildUrl(path, init.params);
    const body = method === 'POST' && init.form ? encodeForm(init.form) : undefined;
    let res: HttpResponse;
    try {
      res = await this.http.request({ method, url, headers: this.headers(), body });
    } catch (err) {
      throw new PetkitTransportError(`HTTP ${method} ${path} failed: ${String(err)}`);
    }
    if (res.status < 200 || res.status >= 300) {
      throw new PetkitApiError(`HTTP ${method} ${path} returned ${res.status}`);
    }
    return unwrapEnvelope(res.body, `${method} ${path}`);
  }
}

/** Unwrap `{ result }` / throw on `{ error }`. Exposed for auth code that reuses it. */
export function unwrapEnvelope(body: unknown, ctx: string): unknown {
  if (body && typeof body === 'object') {
    const obj = body as Record<string, unknown>;
    if ('error' in obj && obj.error && typeof obj.error === 'object') {
      const e = obj.error as { code?: number; msg?: string };
      throw new PetkitApiError(
        `PetKit API error on ${ctx}: ${e.msg ?? 'unknown'} (code ${e.code ?? '?'})`,
        e.code,
      );
    }
    if ('result' in obj) return obj.result;
  }
  return body;
}
