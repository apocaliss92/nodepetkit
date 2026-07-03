import type { BaseDevice } from '../device/base-device.js';

export interface DeviceDump {
  id: string;
  deviceType: string;
  type: string;
  name: string;
  state: Record<string, unknown>;
}
export interface DumperOptions {
  redact?: boolean;
}

/**
 * Build a JSON-safe snapshot of a device for logs / bug reports. With `redact`
 * (default) the device id and name are masked so dumps can be shared safely.
 */
export function createDumper(device: BaseDevice, opts: DumperOptions = {}): { dump(): DeviceDump } {
  const redact = opts.redact ?? true;
  return {
    dump(): DeviceDump {
      return {
        id: redact ? mask(device.id) : device.id,
        deviceType: device.deviceType,
        type: device.type,
        name: redact ? mask(device.name) : device.name,
        state: { ...device.state },
      };
    },
  };
}

function mask(v: string): string {
  if (v.length <= 4) return '*'.repeat(v.length);
  return '*'.repeat(v.length - 4) + v.slice(-4);
}
