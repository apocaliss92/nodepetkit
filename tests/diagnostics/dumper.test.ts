import { describe, it, expect } from 'vitest';
import { createDumper } from '../../src/diagnostics/dumper.js';
import { FeederDevice } from '../../src/models/feeder/feeder-device.js';
import { FakeGateway, info } from '../helpers/fake-gateway.js';

describe('createDumper', () => {
  it('redacts id and name by default', () => {
    const dev = new FeederDevice(
      info({ id: 'ABCDEF1234', name: 'Kitchen', deviceType: 'd4' }),
      new FakeGateway(),
    );
    dev.ingestState({ state: { food: 50 } });
    const dump = createDumper(dev).dump();
    expect(dump.id).toBe('******1234');
    expect(dump.name).toBe('***chen');
    expect(dump.type).toBe('feeder');
    expect(dump.state).toEqual({ state: { food: 50 } });
  });

  it('leaves values intact when redact is false', () => {
    const dev = new FeederDevice(info({ id: 'ABCDEF1234', name: 'Kitchen' }), new FakeGateway());
    const dump = createDumper(dev, { redact: false }).dump();
    expect(dump.id).toBe('ABCDEF1234');
    expect(dump.name).toBe('Kitchen');
  });
});
