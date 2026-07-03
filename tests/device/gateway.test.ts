import { describe, it, expect } from 'vitest';
import { CloudDeviceGateway } from '../../src/device/gateway.js';
import { PetkitHttp, type HttpLike } from '../../src/transport/http.js';
import { info } from '../helpers/fake-gateway.js';

function captured() {
  const calls: any[] = [];
  const fake: HttpLike = {
    request: async (o) => {
      calls.push(o);
      return { status: 200, body: { result: {} } };
    },
  };
  const http = new PetkitHttp(fake, { baseUrl: 'https://api.petkt.com/latest/', session: 'SID' });
  return { gw: new CloudDeviceGateway(http), calls };
}

describe('CloudDeviceGateway', () => {
  it('routes device_detail under the deviceType for feeders', async () => {
    const { gw, calls } = captured();
    await gw.fetchDetail(info({ deviceType: 'd4s' }));
    expect(calls[0].url).toContain('/d4s/device_detail');
    expect(calls[0].body).toBe('id=42');
  });

  it('uses deviceData for fountains and K3', async () => {
    const { gw, calls } = captured();
    await gw.fetchDetail(info({ deviceType: 'w5', id: '7' }));
    expect(calls[0].url).toContain('/w5/deviceData');
    await gw.fetchDetail(info({ deviceType: 'k3', id: '8' }));
    expect(calls[1].url).toContain('/k3/deviceData');
  });

  it('updateSettings serializes kv as JSON and uses legacy `update` for old models', async () => {
    const { gw, calls } = captured();
    await gw.updateSettings(info({ deviceType: 'd4' }), { manualLock: 1 });
    expect(calls[0].url).toContain('/d4/updateSettings');
    expect(decodeURIComponent(calls[0].body)).toContain('kv={"manualLock":1}');

    await gw.updateSettings(info({ deviceType: 'k3' }), { sound: 1 });
    expect(calls[1].url).toContain('/k3/update');
  });

  it('controlDevice derives the type from the action prefix', async () => {
    const { gw, calls } = captured();
    await gw.controlDevice(info({ deviceType: 't4' }), 'start_action', 0);
    expect(calls[0].url).toContain('/t4/controlDevice');
    const body = decodeURIComponent(calls[0].body);
    expect(body).toContain('kv={"start_action":0}');
    expect(body).toContain('type=start');
  });

  it('raw() calls a top-level endpoint without the deviceType prefix', async () => {
    const { gw, calls } = captured();
    await gw.raw('ble/connect', { bleId: '42' });
    expect(calls[0].url).toBe('https://api.petkt.com/latest/ble/connect');
  });
});
