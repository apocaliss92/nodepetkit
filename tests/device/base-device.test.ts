import { describe, it, expect } from 'vitest';
import { BaseDevice } from '../../src/device/base-device.js';
import { FakeGateway, info } from '../helpers/fake-gateway.js';

// Concrete subclass to exercise the protected helpers.
class TestDevice extends BaseDevice {
  read(path: string) {
    return this.field(path);
  }
  poke() {
    return this.updateSetting({ a: 1 });
  }
}

describe('BaseDevice', () => {
  it('exposes roster identity + resolved family type', () => {
    const dev = new TestDevice(info({ deviceType: 't4', name: 'Box' }), new FakeGateway());
    expect(dev.id).toBe('42');
    expect(dev.type).toBe('litter');
    expect(dev.name).toBe('Box');
  });

  it('ingestState emits stateChanged only for real changes', () => {
    const dev = new TestDevice(info(), new FakeGateway());
    const seen: any[] = [];
    dev.on('stateChanged', (p) => seen.push(p.changed));
    dev.ingestState({ food: 80 });
    dev.ingestState({ food: 80 }); // no change → no emit
    dev.ingestState({ food: 60 });
    expect(seen).toEqual([{ food: 80 }, { food: 60 }]);
  });

  it('field() reads nested dot-paths, undefined when missing', () => {
    const dev = new TestDevice(info(), new FakeGateway());
    dev.ingestState({ state: { food: 42, sub: { x: 1 } } });
    expect(dev.read('state.food')).toBe(42);
    expect(dev.read('state.sub.x')).toBe(1);
    expect(dev.read('state.missing')).toBeUndefined();
    expect(dev.read('nope.deep')).toBeUndefined();
  });

  it('refresh() pulls detail from the gateway and ingests it', async () => {
    const gw = new FakeGateway({ state: { food: 55 } });
    const dev = new TestDevice(info(), gw);
    await dev.refresh();
    expect(dev.read('state.food')).toBe(55);
    expect(gw.calls[0].kind).toBe('fetchDetail');
  });

  it('online reflects a polled flag over the roster hint', () => {
    const dev = new TestDevice(info({ online: false }), new FakeGateway());
    expect(dev.online).toBe(false);
    dev.ingestState({ pim: 1 });
    expect(dev.online).toBe(true);
  });

  it('protected updateSetting reaches the gateway', async () => {
    const gw = new FakeGateway();
    const dev = new TestDevice(info(), gw);
    await dev.poke();
    expect(gw.calls[0]).toMatchObject({ kind: 'updateSettings', payload: { a: 1 } });
  });
});
