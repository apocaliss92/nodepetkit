import type { PetkitHttp } from '../transport/http.js';
import type { PetkitDeviceInfo, DeviceState } from '../cloud/types.js';
import type { DeviceGateway } from './base-device.js';
import { deviceTypeForRoster, usesLegacySettings } from './capability.js';

/**
 * Concrete {@link DeviceGateway} over the authenticated PetKit REST gateway.
 *
 * Every device endpoint is routed as `{deviceType}/{endpoint}` (const.py). Detail
 * fetch uses `deviceData` for fountains and K3, `device_detail` otherwise.
 */
export class CloudDeviceGateway implements DeviceGateway {
  constructor(private readonly http: PetkitHttp) {}

  async fetchDetail(info: PetkitDeviceInfo): Promise<DeviceState> {
    const endpoint = detailEndpoint(info.deviceType);
    const res = await this.http.call('POST', `${route(info)}/${endpoint}`, {
      form: { id: info.id },
    });
    return (res ?? {}) as DeviceState;
  }

  async updateSettings(info: PetkitDeviceInfo, setting: Record<string, unknown>): Promise<void> {
    const endpoint = usesLegacySettings(info.deviceType) ? 'update' : 'updateSettings';
    await this.http.call('POST', `${route(info)}/${endpoint}`, {
      form: { id: info.id, kv: JSON.stringify(setting) },
    });
  }

  async controlDevice(info: PetkitDeviceInfo, action: string, value: unknown): Promise<void> {
    const type = action.split('_')[0];
    await this.http.call('POST', `${route(info)}/controlDevice`, {
      form: { id: info.id, kv: JSON.stringify({ [action]: value }), type },
    });
  }

  async request(
    info: PetkitDeviceInfo,
    endpoint: string,
    form: Record<string, unknown>,
  ): Promise<unknown> {
    return this.http.call('POST', `${route(info)}/${endpoint}`, { form });
  }

  async raw(endpoint: string, form: Record<string, unknown>): Promise<unknown> {
    return this.http.call('POST', endpoint, { form });
  }
}

function route(info: PetkitDeviceInfo): string {
  return info.deviceType.toLowerCase();
}

function detailEndpoint(deviceType: string): string {
  const family = deviceTypeForRoster(deviceType);
  const k = deviceType.toLowerCase();
  if (family === 'fountain') return 'deviceData';
  if (family === 'purifier') return k === 'k3' ? 'deviceData' : 'device_detail';
  return 'device_detail';
}
