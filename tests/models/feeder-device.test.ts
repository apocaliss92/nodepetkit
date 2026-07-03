import { describe, it, expect } from 'vitest';
import { FeederDevice } from '../../src/models/feeder/feeder-device.js';
import { FakeGateway, info } from '../helpers/fake-gateway.js';

describe('FeederDevice', () => {
  it('decodes nested state getters', () => {
    const dev = new FeederDevice(info({ deviceType: 'd4s' }), new FakeGateway());
    dev.ingestState({
      state: { food1: 70, food2: 40, batteryPower: 3, desiccantLeftDays: 12, feeding: 1 },
    });
    expect(dev.food1).toBe(70);
    expect(dev.food2).toBe(40);
    expect(dev.batteryPower).toBe(3);
    expect(dev.desiccantLeftDays).toBe(12);
    expect(dev.feeding).toBe(true);
    expect(dev.isDualHopper).toBe(true);
  });

  it('single-hopper feed uses amount + saveDailyFeed', async () => {
    const gw = new FakeGateway();
    const dev = new FeederDevice(info({ deviceType: 'd4' }), gw);
    await dev.feed(25);
    const call = gw.calls[0];
    expect(call).toMatchObject({ kind: 'request', endpoint: 'saveDailyFeed' });
    expect(call.payload).toMatchObject({ deviceId: '42', amount: 25, time: '-1', name: '' });
  });

  it('dual-hopper numeric feed targets amount1', async () => {
    const gw = new FakeGateway();
    const dev = new FeederDevice(info({ deviceType: 'd4s' }), gw);
    await dev.feed(10);
    expect((gw.calls[0].payload as any).amount1).toBe(10);
    expect((gw.calls[0].payload as any).amount).toBeUndefined();
  });

  it('dual-hopper object feed targets both hoppers', async () => {
    const gw = new FakeGateway();
    const dev = new FeederDevice(info({ deviceType: 'd4sh' }), gw);
    await dev.feed({ hopper1: 5, hopper2: 8 });
    expect(gw.calls[0].payload).toMatchObject({ amount1: 5, amount2: 8 });
  });

  it('legacy feeder uses save_dailyfeed + desiccant_reset endpoints', async () => {
    const gw = new FakeGateway();
    const dev = new FeederDevice(info({ deviceType: 'feeder' }), gw);
    await dev.feed(3);
    await dev.resetDesiccant();
    expect(gw.calls[0].endpoint).toBe('save_dailyfeed');
    expect(gw.calls[1].endpoint).toBe('desiccant_reset');
  });

  it('D3-only helpers call the right endpoints', async () => {
    const gw = new FakeGateway();
    const dev = new FeederDevice(info({ deviceType: 'd3' }), gw);
    await dev.callPet();
    await dev.playSound(2);
    expect(gw.calls[0]).toMatchObject({ endpoint: 'callPet', payload: { deviceId: '42' } });
    expect(gw.calls[1]).toMatchObject({
      endpoint: 'playSound',
      payload: { soundId: 2, deviceId: '42' },
    });
  });

  it('setting wrappers go through updateSettings', async () => {
    const gw = new FakeGateway();
    const dev = new FeederDevice(info({ deviceType: 'd4' }), gw);
    await dev.setChildLock(true);
    await dev.setVolume(3);
    await dev.setIndicatorLight(false);
    await dev.setFeedSound(true);
    await dev.setSetting({ foodNotify: 1 });
    expect(gw.calls[0]).toMatchObject({ kind: 'updateSettings', payload: { manualLock: 1 } });
    expect(gw.calls[1]).toMatchObject({ payload: { volume: 3 } });
    expect(gw.calls[2]).toMatchObject({ payload: { lightMode: 0 } });
    expect(gw.calls[3]).toMatchObject({ payload: { feedSound: 1 } });
    expect(gw.calls[4]).toMatchObject({ payload: { foodNotify: 1 } });
  });

  it('cancelFeed + markFoodReplenished hit their endpoints', async () => {
    const gw = new FakeGateway();
    const dev = new FeederDevice(info({ deviceType: 'd4sh' }), gw);
    await dev.cancelFeed();
    await dev.markFoodReplenished();
    expect(gw.calls[0]).toMatchObject({
      endpoint: 'cancelRealtimeFeed',
      payload: { deviceId: '42' },
    });
    expect(gw.calls[1]).toMatchObject({
      endpoint: 'added',
      payload: { deviceId: '42', noRemind: '3' },
    });
  });

  it('errorCode + food getters return undefined when absent', () => {
    const dev = new FeederDevice(info(), new FakeGateway());
    expect(dev.food).toBeUndefined();
    expect(dev.errorCode).toBeUndefined();
    expect(dev.feeding).toBe(false);
  });
});
