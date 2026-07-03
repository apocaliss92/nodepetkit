import { describe, it, expect } from 'vitest';
import { listDevices } from '../../src/cloud/discovery.js';
import { PetkitHttp, type HttpLike } from '../../src/transport/http.js';

function sequencedHttp(bodies: unknown[], calls: any[] = []): PetkitHttp {
  let i = 0;
  const fake: HttpLike = {
    request: async (o) => {
      calls.push(o);
      return { status: 200, body: bodies[i++] };
    },
  };
  return new PetkitHttp(fake, { baseUrl: 'https://api.petkt.com/latest/', session: 'SID' });
}

describe('listDevices', () => {
  it('maps owned devices from family/list', async () => {
    const http = sequencedHttp([
      {
        result: [
          {
            groupId: 10,
            deviceList: [
              { deviceId: 1, deviceName: 'Kitchen', deviceType: 'D4S', groupId: 10 },
              { deviceId: 2, deviceName: 'Litter', deviceType: 'T4', groupId: 10 },
            ],
          },
        ],
      },
    ]);
    const devices = await listDevices(http);
    expect(devices).toHaveLength(2);
    expect(devices[0]).toMatchObject({
      id: '1',
      deviceType: 'd4s',
      name: 'Kitchen',
      groupId: '10',
    });
    expect(devices[1]).toMatchObject({ id: '2', deviceType: 't4' });
  });

  it('falls back to the shared roster for empty groups', async () => {
    const calls: any[] = [];
    const http = sequencedHttp(
      [
        { result: [{ groupId: 20, deviceList: [] }] },
        { result: { devices: [{ id: 99, type: 'W5', deviceTypeAndId: 'w5_99' }] } },
      ],
      calls,
    );
    const devices = await listDevices(http);
    expect(devices).toHaveLength(1);
    expect(devices[0]).toMatchObject({ id: '99', deviceType: 'w5', groupId: '20' });
    // second call is the shared roster POST
    expect(calls[1].url).toContain('discovery/device_roster_v2');
    expect(calls[1].body).toContain('groupId=20');
  });

  it('skips devices without an id', async () => {
    const http = sequencedHttp([
      { result: [{ groupId: 1, deviceList: [{ deviceName: 'ghost' }] }] },
    ]);
    expect(await listDevices(http)).toEqual([]);
  });
});
