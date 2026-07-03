import { PetkitHttp, type HttpLike } from '../transport/http.js';
import { md5Hex, pythonDictRepr, tzOffsetHours } from '../transport/crypto.js';
import { PetkitAuthError } from '../transport/errors.js';
import type { PetkitSession } from './session.js';

export const PASSPORT_URL = 'https://passport.petkt.com/';
export const CHINA_GATEWAY = 'https://api.petkit.cn/6/';
const API_VERSION = '13.2.1';

// CLIENT_NFO (const.py:116) — the base client-info dict, minus the two tz keys injected at login.
const CLIENT_NFO = {
  locale: 'en-US',
  name: '23127PN0CG',
  osVersion: '16.1',
  phoneBrand: 'Xiaomi',
  platform: 'android',
  source: 'app.petkit-android',
  version: API_VERSION,
} as const;

export interface RegionServer {
  id: string;
  name: string;
  gateway: string;
  accountType?: string;
}

/** Build the `client` login field the way the app does: `str(dict)` incl. timezone keys. */
export function buildClientInfo(timezone: string): string {
  return pythonDictRepr({
    ...CLIENT_NFO,
    timezoneId: timezone,
    timezone: tzOffsetHours(timezone),
  });
}

/**
 * Resolve a region name/id to its gateway base URL via `GET v1/regionservers` on the
 * passport server. China is special-cased (never listed by regionservers).
 */
export async function resolveRegion(
  passport: PetkitHttp,
  region: string,
): Promise<{ gateway: string; region: string }> {
  const r = region.trim().toLowerCase();
  if (r === 'china' || r === 'cn') return { gateway: CHINA_GATEWAY, region: 'cn' };

  const res = (await passport.call('GET', 'v1/regionservers')) as
    { list?: RegionServer[] } | undefined;
  const list = res?.list ?? [];
  const match = list.find((s) => s.name?.toLowerCase() === r || s.id?.toLowerCase() === r);
  if (!match) {
    throw new PetkitAuthError(
      `region "${region}" not found among ${list.length} PetKit region servers`,
    );
  }
  return { gateway: match.gateway, region: match.id.toLowerCase() };
}

interface LoginResponse {
  session?: {
    id?: string;
    userId?: string;
    expiresIn?: number;
    createdAt?: string;
    region?: string | null;
  };
}

/**
 * Password login against a region gateway. `http` must already point at the resolved
 * gateway. Returns the session bound to that gateway.
 */
export async function login(
  http: PetkitHttp,
  creds: { username: string; password: string },
  opts: { region: string; timezone: string },
): Promise<PetkitSession> {
  const res = (await http.call('POST', 'user/login', {
    form: {
      client: buildClientInfo(opts.timezone),
      encrypt: '1',
      region: opts.region,
      username: creds.username,
      password: md5Hex(creds.password),
      oldVersion: API_VERSION,
    },
  })) as LoginResponse | undefined;

  return sessionFromResponse(res, opts.region, http.baseUrl);
}

/** Email-code (passwordless) login. Request the code first via {@link requestLoginCode}. */
export async function loginWithCode(
  http: PetkitHttp,
  creds: { username: string; validCode: string },
  opts: { region: string; timezone: string },
): Promise<PetkitSession> {
  const res = (await http.call('POST', 'user/login', {
    form: {
      client: buildClientInfo(opts.timezone),
      encrypt: '1',
      region: opts.region,
      username: creds.username,
      validCode: creds.validCode,
      oldVersion: API_VERSION,
    },
  })) as LoginResponse | undefined;

  return sessionFromResponse(res, opts.region, http.baseUrl);
}

/** Trigger PetKit to email a one-time login code. */
export async function requestLoginCode(http: PetkitHttp, username: string): Promise<void> {
  await http.call('GET', 'user/sendcodeforquicklogin', { params: { username } });
}

function sessionFromResponse(
  res: LoginResponse | undefined,
  region: string,
  gateway: string,
): PetkitSession {
  const s = res?.session;
  if (!s || typeof s.id !== 'string' || s.id.length === 0) {
    throw new PetkitAuthError('login failed: no session id in response');
  }
  return {
    id: s.id,
    userId: String(s.userId ?? ''),
    expiresIn: Number(s.expiresIn ?? 0),
    createdAt: String(s.createdAt ?? ''),
    region: (s.region ?? region).toLowerCase(),
    gateway,
  };
}

export { createFetchHttp } from '../transport/http.js';
export type { HttpLike };
