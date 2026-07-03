import { describe, it, expect } from 'vitest';
import { PetkitHttp, encodeForm, unwrapEnvelope, type HttpLike } from '../../src/transport/http.js';
import { PetkitApiError, PetkitTransportError } from '../../src/transport/errors.js';

function fakeHttp(res: { status: number; body: unknown }, captured: any = {}): HttpLike {
  return {
    request: async (o) => {
      Object.assign(captured, o);
      return res;
    },
  };
}

describe('encodeForm', () => {
  it('urlencodes fields and skips null/undefined', () => {
    expect(encodeForm({ a: '1', b: 2, c: null, d: undefined })).toBe('a=1&b=2');
  });
});

describe('unwrapEnvelope', () => {
  it('returns the result payload on success', () => {
    expect(unwrapEnvelope({ result: { ok: 1 } }, 'ctx')).toEqual({ ok: 1 });
  });
  it('throws PetkitApiError with code on error envelope', () => {
    try {
      unwrapEnvelope({ error: { code: 5, msg: 'session expired' } }, 'ctx');
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(PetkitApiError);
      expect((e as PetkitApiError).code).toBe(5);
    }
  });
  it('passes through non-enveloped bodies', () => {
    expect(unwrapEnvelope('#EXTM3U', 'ctx')).toBe('#EXTM3U');
  });
});

describe('PetkitHttp', () => {
  it('POSTs form body to base+path and attaches session headers', async () => {
    const cap: any = {};
    const http = new PetkitHttp(fakeHttp({ status: 200, body: { result: 'ok' } }, cap), {
      baseUrl: 'https://api.petkt.com/latest/',
      session: 'SID',
      timezone: 'Europe/Berlin',
    });
    const out = await http.call('POST', 'd4/device_detail', { form: { id: '42' } });
    expect(out).toBe('ok');
    expect(cap.method).toBe('POST');
    expect(cap.url).toBe('https://api.petkt.com/latest/d4/device_detail');
    expect(cap.body).toBe('id=42');
    expect(cap.headers['X-Session']).toBe('SID');
    expect(cap.headers['F-Session']).toBe('SID');
    expect(cap.headers['X-Api-Version']).toBe('13.2.1');
  });

  it('adds query params for GET', async () => {
    const cap: any = {};
    const http = new PetkitHttp(fakeHttp({ status: 200, body: { result: [] } }, cap), {
      baseUrl: 'https://passport.petkt.com/',
    });
    await http.call('GET', 'user/sendcodeforquicklogin', { params: { username: 'a@b.com' } });
    expect(cap.url).toBe(
      'https://passport.petkt.com/user/sendcodeforquicklogin?username=a%40b.com',
    );
    expect(cap.body).toBeUndefined();
  });

  it('omits session headers before login', async () => {
    const cap: any = {};
    const http = new PetkitHttp(fakeHttp({ status: 200, body: { result: 1 } }, cap), {
      baseUrl: 'https://passport.petkt.com/',
    });
    await http.call('GET', 'v1/regionservers');
    expect(cap.headers['X-Session']).toBeUndefined();
  });

  it('throws PetkitApiError on non-2xx', async () => {
    const http = new PetkitHttp(fakeHttp({ status: 500, body: null }), { baseUrl: 'https://x/' });
    await expect(http.call('GET', 'y')).rejects.toBeInstanceOf(PetkitApiError);
  });

  it('wraps transport errors', async () => {
    const http = new PetkitHttp(
      {
        request: async () => {
          throw new Error('net');
        },
      },
      { baseUrl: 'https://x/' },
    );
    await expect(http.call('GET', 'y')).rejects.toBeInstanceOf(PetkitTransportError);
  });
});
