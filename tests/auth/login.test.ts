import { describe, it, expect } from 'vitest';
import {
  login,
  loginWithCode,
  requestLoginCode,
  resolveRegion,
  buildClientInfo,
  CHINA_GATEWAY,
} from '../../src/auth/login.js';
import { PetkitHttp, type HttpLike } from '../../src/transport/http.js';
import { PetkitAuthError } from '../../src/transport/errors.js';

function http(body: unknown, cap: any = {}): PetkitHttp {
  const fake: HttpLike = {
    request: async (o) => {
      Object.assign(cap, o);
      return { status: 200, body };
    },
  };
  return new PetkitHttp(fake, { baseUrl: 'https://api.petkt.com/latest/' });
}

describe('buildClientInfo', () => {
  it('serializes the client dict Python-style with tz keys', () => {
    const s = buildClientInfo('Europe/Berlin');
    expect(s).toContain("'platform': 'android'");
    expect(s).toContain("'source': 'app.petkit-android'");
    expect(s).toContain("'timezoneId': 'Europe/Berlin'");
  });
});

describe('resolveRegion', () => {
  it('special-cases china without hitting the network', async () => {
    const passport = http(null);
    expect(await resolveRegion(passport, 'china')).toEqual({
      gateway: CHINA_GATEWAY,
      region: 'cn',
    });
  });
  it('matches a region server by name or id', async () => {
    const passport = http({
      result: {
        list: [
          { id: 'DE', name: 'germany', gateway: 'https://api.eu-pet.com/latest/' },
          { id: 'US', name: 'united_states', gateway: 'https://api.petkt.com/latest/' },
        ],
      },
    });
    expect(await resolveRegion(passport, 'us')).toEqual({
      gateway: 'https://api.petkt.com/latest/',
      region: 'us',
    });
    const p2 = http({
      result: { list: [{ id: 'DE', name: 'germany', gateway: 'https://api.eu-pet.com/latest/' }] },
    });
    expect(await resolveRegion(p2, 'germany')).toEqual({
      gateway: 'https://api.eu-pet.com/latest/',
      region: 'de',
    });
  });
  it('throws when the region is unknown', async () => {
    const passport = http({ result: { list: [] } });
    await expect(resolveRegion(passport, 'zz')).rejects.toBeInstanceOf(PetkitAuthError);
  });
});

describe('login', () => {
  it('posts md5 password + client + region and returns the session', async () => {
    const cap: any = {};
    const h = http(
      {
        result: {
          session: {
            id: 'SID',
            userId: '7',
            expiresIn: 86400,
            createdAt: '2026-07-03T00:00:00.000+00:00',
          },
        },
      },
      cap,
    );
    const s = await login(
      h,
      { username: 'a@b.com', password: 'password' },
      { region: 'de', timezone: 'Europe/Berlin' },
    );
    expect(s.id).toBe('SID');
    expect(s.userId).toBe('7');
    expect(s.region).toBe('de');
    expect(s.gateway).toBe('https://api.petkt.com/latest/');
    // form body carries the md5 hash + region + encrypt flag
    expect(cap.body).toContain('password=5f4dcc3b5aa765d61d8327deb882cf99');
    expect(cap.body).toContain('region=de');
    expect(cap.body).toContain('encrypt=1');
    expect(cap.body).toContain('oldVersion=13.2.1');
  });

  it('throws PetkitAuthError when the session is missing', async () => {
    const h = http({ result: {} });
    await expect(
      login(h, { username: 'a@b.com', password: 'x' }, { region: 'de', timezone: 'Europe/Berlin' }),
    ).rejects.toBeInstanceOf(PetkitAuthError);
  });
});

describe('email-code login', () => {
  it('requestLoginCode hits sendcodeforquicklogin with the username', async () => {
    const cap: any = {};
    await requestLoginCode(http(null, cap), 'a@b.com');
    expect(cap.url).toContain('user/sendcodeforquicklogin');
    expect(cap.url).toContain('username=a%40b.com');
  });

  it('loginWithCode posts validCode instead of password', async () => {
    const cap: any = {};
    const h = http(
      {
        result: {
          session: {
            id: 'SID',
            userId: '1',
            expiresIn: 10,
            createdAt: '2026-07-03T00:00:00.000+00:00',
          },
        },
      },
      cap,
    );
    const s = await loginWithCode(
      h,
      { username: 'a@b.com', validCode: '1234' },
      { region: 'de', timezone: 'Europe/Berlin' },
    );
    expect(s.id).toBe('SID');
    expect(cap.body).toContain('validCode=1234');
    expect(cap.body).not.toContain('password=');
  });
});
