import { describe, it, expect } from 'vitest';
import { LitterDevice } from '../../src/models/litter/litter-device.js';
import { FakeGateway, info } from '../helpers/fake-gateway.js';

const litter = (gw: FakeGateway) => new LitterDevice(info({ deviceType: 't4', id: '5' }), gw);

describe('LitterDevice', () => {
  it('decodes top-level state getters', () => {
    const dev = litter(new FakeGateway());
    dev.ingestState({
      boxFull: 1,
      sandPercent: 65,
      sandLack: 0,
      deodorantLeftDays: 8,
      usedTimes: 3,
    });
    expect(dev.boxFull).toBe(true);
    expect(dev.sandPercent).toBe(65);
    expect(dev.sandLack).toBe(false);
    expect(dev.deodorantLeftDays).toBe(8);
    expect(dev.usedTimes).toBe(3);
  });

  it('start actions map to controlDevice with LBCommand values', async () => {
    const gw = new FakeGateway();
    const dev = litter(gw);
    await dev.startCleaning();
    await dev.dumpLitter();
    await dev.removeOdor();
    await dev.levelLitter();
    expect(gw.calls[0]).toMatchObject({
      kind: 'controlDevice',
      action: 'start_action',
      payload: 0,
    });
    expect(gw.calls[1]).toMatchObject({ action: 'start_action', payload: 1 });
    expect(gw.calls[2]).toMatchObject({ action: 'start_action', payload: 2 });
    expect(gw.calls[3]).toMatchObject({ action: 'start_action', payload: 4 });
  });

  it('light + maintenance toggle between start and end actions', async () => {
    const gw = new FakeGateway();
    const dev = litter(gw);
    await dev.setLight(true);
    await dev.setLight(false);
    await dev.setMaintenance(true);
    expect(gw.calls[0]).toMatchObject({ action: 'start_action', payload: 7 });
    expect(gw.calls[1]).toMatchObject({ action: 'end_action', payload: 7 });
    expect(gw.calls[2]).toMatchObject({ action: 'start_action', payload: 9 });
  });

  it('power uses power_action 1/0', async () => {
    const gw = new FakeGateway();
    await litter(gw).setPower(false);
    expect(gw.calls[0]).toMatchObject({ action: 'power_action', payload: 0 });
  });

  it('N50 deodorant reset uses the dedicated endpoint', async () => {
    const gw = new FakeGateway();
    await litter(gw).resetN50Deodorant();
    expect(gw.calls[0]).toMatchObject({
      kind: 'request',
      endpoint: 'deodorantReset',
      payload: { deviceId: '5' },
    });
  });

  it('settings wrappers go through updateSettings', async () => {
    const gw = new FakeGateway();
    const dev = litter(gw);
    await dev.setAutoClean(true);
    await dev.setSandType(2);
    await dev.setAutoInterval(900);
    await dev.setChildLock(true);
    await dev.setSetting({ lightMode: 1 });
    expect(gw.calls[0]).toMatchObject({ payload: { autoWork: 1 } });
    expect(gw.calls[1]).toMatchObject({ payload: { sandType: 2 } });
    expect(gw.calls[2]).toMatchObject({ payload: { autoIntervalMin: 900 } });
    expect(gw.calls[3]).toMatchObject({ payload: { manualLock: 1 } });
    expect(gw.calls[4]).toMatchObject({ payload: { lightMode: 1 } });
  });

  it('stop + resetN60 + maintenance-off go through controlDevice', async () => {
    const gw = new FakeGateway();
    const dev = litter(gw);
    await dev.stop(0);
    await dev.resetN60Deodorizer();
    await dev.setMaintenance(false);
    expect(gw.calls[0]).toMatchObject({ action: 'stop_action', payload: 0 });
    expect(gw.calls[1]).toMatchObject({ action: 'start_action', payload: 10 });
    expect(gw.calls[2]).toMatchObject({ action: 'end_action', payload: 9 });
  });
});
