import type { DeviceGateway } from '../../src/device/base-device.js';
import type { PetkitDeviceInfo, DeviceState } from '../../src/cloud/types.js';

export interface RecordedCall {
  kind: string;
  endpoint?: string;
  action?: string;
  payload: unknown;
}

/** In-memory DeviceGateway that records every call and returns a canned detail. */
export class FakeGateway implements DeviceGateway {
  readonly calls: RecordedCall[] = [];
  constructor(public detail: DeviceState = {}) {}

  async fetchDetail(_info: PetkitDeviceInfo): Promise<DeviceState> {
    this.calls.push({ kind: 'fetchDetail', payload: null });
    return this.detail;
  }
  async updateSettings(_info: PetkitDeviceInfo, setting: Record<string, unknown>): Promise<void> {
    this.calls.push({ kind: 'updateSettings', payload: setting });
  }
  async controlDevice(_info: PetkitDeviceInfo, action: string, value: unknown): Promise<void> {
    this.calls.push({ kind: 'controlDevice', action, payload: value });
  }
  async request(
    _info: PetkitDeviceInfo,
    endpoint: string,
    form: Record<string, unknown>,
  ): Promise<unknown> {
    this.calls.push({ kind: 'request', endpoint, payload: form });
    return { result: 'ok' };
  }
  async raw(endpoint: string, form: Record<string, unknown>): Promise<unknown> {
    this.calls.push({ kind: 'raw', endpoint, payload: form });
    return 1;
  }
}

export function info(overrides: Partial<PetkitDeviceInfo> = {}): PetkitDeviceInfo {
  return {
    id: '42',
    deviceType: 'd4',
    model: 'd4',
    name: 'Feeder',
    groupId: '1',
    online: true,
    raw: {},
    ...overrides,
  };
}
