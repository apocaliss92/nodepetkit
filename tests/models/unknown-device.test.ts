import { describe, it, expect } from 'vitest';
import { UnknownDevice } from '../../src/models/unknown/unknown-device.js';
import { FakeGateway, info } from '../helpers/fake-gateway.js';

describe('UnknownDevice', () => {
  it('exposes raw state and passthrough command primitives', async () => {
    const gw = new FakeGateway();
    const dev = new UnknownDevice(info({ deviceType: 'x99' }), gw);
    dev.ingestState({ state: { foo: 1 } });
    expect(dev.type).toBe('unknown');
    expect(dev.get('state.foo')).toBe(1);
    await dev.applySettings({ bar: 2 });
    await dev.sendControl('mode_action', 3);
    expect(gw.calls[0]).toMatchObject({ kind: 'updateSettings', payload: { bar: 2 } });
    expect(gw.calls[1]).toMatchObject({ kind: 'controlDevice', action: 'mode_action', payload: 3 });
  });
});
