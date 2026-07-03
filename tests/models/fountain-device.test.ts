import { describe, it, expect } from 'vitest';
import { FountainDevice } from '../../src/models/fountain/fountain-device.js';
import { buildBleCommand, FOUNTAIN_COMMAND } from '../../src/models/fountain/ble.js';
import { FakeGateway, info } from '../helpers/fake-gateway.js';

const fountain = (gw: FakeGateway) =>
  new FountainDevice(info({ deviceType: 'ctw3', id: '9', raw: { mac: 'AA:BB' } }), gw);
const noSleep = async () => {};

describe('buildBleCommand', () => {
  it('wraps the command bytes with start/end trame and inserts the counter at index 2', () => {
    const { cmd, data } = buildBleCommand('POWER_ON', 7);
    expect(cmd).toBe(220);
    const frame = Array.from(Buffer.from(decodeURIComponent(data), 'base64'));
    // [250,252,253] + [220,1,<counter=7>,3,0,1,1,1] + [251]
    expect(frame).toEqual([250, 252, 253, 220, 1, 7, 3, 0, 1, 1, 1, 251]);
  });
  it('exposes the documented command tables', () => {
    expect(FOUNTAIN_COMMAND.RESET_FILTER).toEqual([222, 1, 0, 0]);
  });
});

describe('FountainDevice state', () => {
  it('decodes nested status + top-level fields', () => {
    const dev = fountain(new FakeGateway());
    dev.ingestState({
      mode: 1,
      status: { powerStatus: 1, runStatus: 0 },
      filterPercent: 80,
      electricity: { batteryPercent: 90 },
    });
    expect(dev.mode).toBe(1);
    expect(dev.powered).toBe(true);
    expect(dev.running).toBe(false);
    expect(dev.filterPercent).toBe(80);
    expect(dev.batteryPercent).toBe(90);
  });
});

describe('FountainDevice cloud settings', () => {
  it('light ring goes through updateSettings', async () => {
    const gw = new FakeGateway();
    await fountain(gw).setLightRing(true);
    expect(gw.calls[0]).toMatchObject({ kind: 'updateSettings', payload: { lampRingSwitch: 1 } });
  });
});

describe('FountainDevice BLE control', () => {
  it('runs connect → poll → controlDevice → cancel', async () => {
    const gw = new FakeGateway();
    // connect returns {state:1}; poll returns 1 (connected); control returns 1; cancel ignored
    const raws: unknown[] = [{ state: 1 }, 1, 1, 1];
    let i = 0;
    gw.raw = async (endpoint: string, form: Record<string, unknown>) => {
      gw.calls.push({ kind: 'raw', endpoint, payload: form });
      return raws[i++];
    };
    await fountain(gw).powerOn(); // uses default sleep but poll returns connected immediately
    const endpoints = gw.calls.map((c) => c.endpoint);
    expect(endpoints).toEqual(['ble/connect', 'ble/poll', 'ble/controlDevice', 'ble/cancel']);
    const control = gw.calls[2].payload as any;
    expect(control.cmd).toBe(220);
    expect(control.bleId).toBe('9');
  });

  it('throws when no relay accepts the connection', async () => {
    const gw = new FakeGateway();
    gw.raw = async () => ({ state: 0 });
    await expect(fountain(gw).bleControl('POWER_OFF', noSleep)).rejects.toThrow(/connect refused/);
  });

  it('throws when the relay never reports connected', async () => {
    const gw = new FakeGateway();
    let i = 0;
    gw.raw = async () => {
      i++;
      return i === 1 ? { state: 1 } : 2;
    }; // connect ok, poll never == 1
    await expect(fountain(gw).bleControl('POWER_ON', noSleep)).rejects.toThrow(
      /did not reach connected/,
    );
  });

  it('all BLE convenience helpers issue a control frame', async () => {
    const arm = (gw: FakeGateway) => {
      let i = 0;
      const seq: unknown[] = [{ state: 1 }, 1, 1, 1];
      gw.raw = async (endpoint: string, form: Record<string, unknown>) => {
        gw.calls.push({ kind: 'raw', endpoint, payload: form });
        return seq[i++ % seq.length];
      };
    };
    const helpers: Array<(d: FountainDevice) => Promise<void>> = [
      (d) => d.powerOff(),
      (d) => d.pause(),
      (d) => d.resume(),
      (d) => d.setNormalMode(),
      (d) => d.setSmartMode(),
      (d) => d.resetFilter(),
    ];
    for (const run of helpers) {
      const gw = new FakeGateway();
      arm(gw);
      await run(fountain(gw));
      expect(gw.calls.map((c) => c.endpoint)).toEqual([
        'ble/connect',
        'ble/poll',
        'ble/controlDevice',
        'ble/cancel',
      ]);
    }
  });

  it('extra cloud settings go through updateSettings', async () => {
    const gw = new FakeGateway();
    const dev = fountain(gw);
    await dev.setLightBrightness(2);
    await dev.setDoNotDisturb(true);
    await dev.setSetting({ smartWorkingTime: 60 });
    expect(gw.calls[0]).toMatchObject({ payload: { lampRingBrightness: 2 } });
    expect(gw.calls[1]).toMatchObject({ payload: { noDisturbingSwitch: 1 } });
    expect(gw.calls[2]).toMatchObject({ payload: { smartWorkingTime: 60 } });
  });
});
