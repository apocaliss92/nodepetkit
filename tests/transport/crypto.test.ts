import { describe, it, expect } from 'vitest';
import { md5Hex, pythonDictRepr, tzOffsetHours, yyyymmdd } from '../../src/transport/crypto.js';

describe('md5Hex', () => {
  it('produces lowercase hex md5', () => {
    expect(md5Hex('password')).toBe('5f4dcc3b5aa765d61d8327deb882cf99');
  });
});

describe('pythonDictRepr', () => {
  it('single-quotes keys and string values like str(dict)', () => {
    expect(pythonDictRepr({ locale: 'en-US', platform: 'android' })).toBe(
      "{'locale': 'en-US', 'platform': 'android'}",
    );
  });
  it('renders numbers bare and booleans/null Python-style', () => {
    expect(pythonDictRepr({ n: 3, ok: true, no: false, x: null })).toBe(
      "{'n': 3, 'ok': True, 'no': False, 'x': None}",
    );
  });
  it('escapes embedded single quotes', () => {
    expect(pythonDictRepr({ name: "o'brien" })).toBe("{'name': 'o\\'brien'}");
  });
});

describe('tzOffsetHours', () => {
  it('returns a decimal-hour offset string for a known zone', () => {
    // Fixed instant in January so DST does not vary the result.
    const at = new Date('2026-01-15T12:00:00Z');
    expect(tzOffsetHours('Europe/Berlin', at)).toBe('1.0');
    expect(tzOffsetHours('America/New_York', at)).toBe('-5.0');
    expect(tzOffsetHours('UTC', at)).toBe('0.0');
    expect(tzOffsetHours('Asia/Kolkata', at)).toBe('5.5');
  });
  it('falls back to 0.0 for an unknown zone', () => {
    expect(tzOffsetHours('Not/AZone')).toBe('0.0');
  });
});

describe('yyyymmdd', () => {
  it('formats a date as YYYYMMDD', () => {
    expect(yyyymmdd(new Date('2026-07-03T10:00:00'))).toBe('20260703');
  });
});
