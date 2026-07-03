import { describe, it, expect } from 'vitest';
import { isSessionExpired, type PetkitSession } from '../../src/auth/session.js';

const base: PetkitSession = {
  id: 'SID',
  userId: '1',
  expiresIn: 3600,
  createdAt: '2026-07-03T00:00:00.000+00:00',
  region: 'de',
  gateway: 'https://x/',
};

describe('isSessionExpired', () => {
  it('is false before the lifetime elapses', () => {
    expect(isSessionExpired(base, new Date('2026-07-03T00:30:00Z'))).toBe(false);
  });
  it('is true after the lifetime elapses', () => {
    expect(isSessionExpired(base, new Date('2026-07-03T02:00:00Z'))).toBe(true);
  });
  it('assumes valid when createdAt is unparseable', () => {
    expect(isSessionExpired({ ...base, createdAt: '' }, new Date())).toBe(false);
  });
});
