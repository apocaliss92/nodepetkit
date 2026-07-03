import { createHash } from 'node:crypto';

/** Lowercase-hex MD5 of the password, as PetKit's `user/login` expects. */
export function md5Hex(input: string): string {
  return createHash('md5').update(input, 'utf8').digest('hex');
}

/**
 * Serialize an object the way Python's `str(dict)` does: single-quoted keys and
 * string values, `True`/`False`/`None` for booleans/null, bare numbers.
 *
 * PetKit's app sends the `client` login field as a literal `str(dict)` (NOT JSON),
 * so the wire form must be reproduced exactly. Only the flat primitive shapes used
 * by the client-info payload are supported.
 */
export function pythonDictRepr(obj: Record<string, unknown>): string {
  const parts = Object.entries(obj).map(([k, v]) => `${reprScalar(k)}: ${reprScalar(v)}`);
  return `{${parts.join(', ')}}`;
}

function reprScalar(v: unknown): string {
  if (v === null || v === undefined) return 'None';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

/**
 * UTC offset of an IANA timezone in whole/decimal hours, as a string (e.g. `"1.0"`,
 * `"-5.0"`) — the format PetKit's `X-Timezone` header and login `timezone` field use.
 * Falls back to `"0.0"` for an unknown zone.
 */
export function tzOffsetHours(tz: string, at: Date = new Date()): string {
  try {
    const dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' });
    const name = dtf.formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+0';
    const m = /GMT([+-]?\d{1,2})(?::(\d{2}))?/.exec(name);
    if (!m) return '0.0';
    const hours = Number(m[1]);
    const mins = m[2] ? Number(m[2]) / 60 : 0;
    const total = hours + (hours < 0 ? -mins : mins);
    return pyFloat(total);
  } catch {
    return '0.0';
  }
}

/** Format a number the way Python's `str(float)` does: integers keep a trailing `.0`. */
function pyFloat(n: number): string {
  return Number.isInteger(n) ? `${n}.0` : String(n);
}

/** Current epoch date in PetKit's `YYYYMMDD` form (used by record/feed endpoints). */
export function yyyymmdd(at: Date = new Date()): string {
  const y = at.getFullYear();
  const m = String(at.getMonth() + 1).padStart(2, '0');
  const d = String(at.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}
