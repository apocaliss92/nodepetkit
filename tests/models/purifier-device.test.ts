import { describe, it, expect } from 'vitest';
import { PurifierDevice } from '../../src/models/purifier/purifier-device.js';
import { PUR_MODE } from '../../src/models/purifier/enums.js';
import { FakeGateway, info } from '../helpers/fake-gateway.js';

const purifier = (gw: FakeGateway) => new PurifierDevice(info({ deviceType: 'k2', id: '3' }), gw);

describe('PurifierDevice', () => {
  it('decodes nested + top-level state', () => {
    const dev = purifier(new FakeGateway());
    dev.ingestState({ state: { mode: 2, power: 1, humidity: 55, temp: 21 }, liquidLack: 1 });
    expect(dev.mode).toBe(2);
    expect(dev.power).toBe(true);
    expect(dev.humidity).toBe(55);
    expect(dev.temperature).toBe(21);
    expect(dev.liquidLack).toBe(true);
  });

  it('power + mode go through controlDevice', async () => {
    const gw = new FakeGateway();
    const dev = purifier(gw);
    await dev.setPower(true);
    await dev.setMode(PUR_MODE.STRONG);
    expect(gw.calls[0]).toMatchObject({ action: 'power_action', payload: 1 });
    expect(gw.calls[1]).toMatchObject({ action: 'mode_action', payload: 3 });
  });

  it('settings wrappers go through updateSettings', async () => {
    const gw = new FakeGateway();
    const dev = purifier(gw);
    await dev.setChildLock(true);
    await dev.setAutoWork(false);
    await dev.setSetting({ lightMode: 1 });
    expect(gw.calls[0]).toMatchObject({ kind: 'updateSettings', payload: { manualLock: 1 } });
    expect(gw.calls[1]).toMatchObject({ payload: { autoWork: 0 } });
    expect(gw.calls[2]).toMatchObject({ payload: { lightMode: 1 } });
  });

  it('liquid + undefined getters behave', () => {
    const dev = purifier(new FakeGateway());
    expect(dev.mode).toBeUndefined();
    expect(dev.power).toBe(false);
    dev.ingestState({ state: { liquid: 30 } });
    expect(dev.liquid).toBe(30);
  });
});
