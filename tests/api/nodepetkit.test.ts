import { describe, it, expect } from 'vitest';
import { Nodepetkit } from '../../src/api/nodepetkit.js';
import { FeederDevice } from '../../src/models/feeder/feeder-device.js';
import { LitterDevice } from '../../src/models/litter/litter-device.js';
import type { HttpLike } from '../../src/transport/http.js';

/** Route a fake HTTP by URL substring so the whole login→discover→create flow can run. */
function routedHttp(routes: Array<[string, unknown]>, calls: any[] = []): HttpLike {
  return {
    request: async (o) => {
      calls.push(o);
      const hit = routes.find(([frag]) => o.url.includes(frag));
      return { status: 200, body: hit ? hit[1] : { result: {} } };
    },
  };
}

describe('Nodepetkit', () => {
  it('logs in via passport→gateway then discovers and materialises devices', async () => {
    const calls: any[] = [];
    const http = routedHttp(
      [
        [
          'v1/regionservers',
          {
            result: {
              list: [{ id: 'US', name: 'united_states', gateway: 'https://api.petkt.com/latest/' }],
            },
          },
        ],
        [
          'user/login',
          {
            result: {
              session: {
                id: 'SID',
                userId: '1',
                expiresIn: 86400,
                createdAt: '2026-07-03T00:00:00.000+00:00',
              },
            },
          },
        ],
        [
          'group/family/list',
          {
            result: [
              {
                groupId: 1,
                deviceList: [
                  { deviceId: 100, deviceName: 'Bowl', deviceType: 'D4', groupId: 1 },
                  { deviceId: 200, deviceName: 'Box', deviceType: 'T4', groupId: 1 },
                ],
              },
            ],
          },
        ],
        ['d4/device_detail', { result: { state: { food: 90 } } }],
        ['t4/device_detail', { result: { sandPercent: 70 } }],
      ],
      calls,
    );

    const petkit = new Nodepetkit(
      { email: 'a@b.com', password: 'secret' },
      { region: 'us' },
      { http },
    );
    await petkit.login();
    expect(petkit.getSession()?.gateway).toBe('https://api.petkt.com/latest/');

    const devices = await petkit.discoverDevices();
    expect(devices.map((d) => d.deviceType)).toEqual(['d4', 't4']);

    const feeder = (await petkit.createDevice(devices[0])) as FeederDevice;
    const litter = (await petkit.createDevice(devices[1])) as LitterDevice;
    expect(feeder).toBeInstanceOf(FeederDevice);
    expect(feeder.food).toBe(90);
    expect(litter).toBeInstanceOf(LitterDevice);
    expect(litter.sandPercent).toBe(70);
  });

  it('token auth skips login and binds the given gateway', async () => {
    const petkit = new Nodepetkit(
      { token: 'TOK', region: 'us', gateway: 'https://api.petkt.com/latest/' },
      {},
      { http: routedHttp([]) },
    );
    await petkit.login();
    expect(petkit.getSession()).toMatchObject({
      id: 'TOK',
      gateway: 'https://api.petkt.com/latest/',
    });
  });

  it('token auth without a gateway resolves one via passport', async () => {
    const http = routedHttp([
      [
        'v1/regionservers',
        {
          result: {
            list: [{ id: 'US', name: 'united_states', gateway: 'https://api.petkt.com/latest/' }],
          },
        },
      ],
    ]);
    const petkit = new Nodepetkit({ token: 'TOK', region: 'us' }, {}, { http });
    await petkit.login();
    expect(petkit.getSession()?.gateway).toBe('https://api.petkt.com/latest/');
  });

  it('token auth for china uses the china gateway without a network call', async () => {
    const petkit = new Nodepetkit({ token: 'TOK', region: 'cn' }, {}, { http: routedHttp([]) });
    await petkit.login();
    expect(petkit.getSession()?.gateway).toBe('https://api.petkit.cn/6/');
  });

  it('createDevice before login throws', async () => {
    const petkit = new Nodepetkit(
      { email: 'a@b.com', password: 'x' },
      {},
      { http: routedHttp([]) },
    );
    await expect(
      petkit.createDevice({
        id: '1',
        deviceType: 'd4',
        model: 'd4',
        name: 'x',
        groupId: '1',
        online: true,
        raw: {},
      }),
    ).rejects.toThrow(/login/);
  });

  it('discoverDevices before login throws', async () => {
    const petkit = new Nodepetkit(
      { email: 'a@b.com', password: 'x' },
      {},
      { http: routedHttp([]) },
    );
    await expect(petkit.discoverDevices()).rejects.toThrow(/login/);
  });
});
