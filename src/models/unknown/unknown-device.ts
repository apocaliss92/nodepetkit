import { BaseDevice } from '../../device/base-device.js';

/**
 * Fallback for any device type nodepetkit does not model yet. Exposes raw state and
 * the low-level command primitives so callers can still poke unrecognised devices.
 */
export class UnknownDevice extends BaseDevice {
  /** Read any nested state field by dot-path. */
  get<T = unknown>(path: string): T | undefined {
    return this.field<T>(path);
  }
  /** Apply a raw `updateSettings` payload. */
  applySettings(setting: Record<string, unknown>): Promise<void> {
    return this.updateSetting(setting);
  }
  /** Send a raw `controlDevice` action. */
  sendControl(action: string, value: unknown): Promise<void> {
    return this.control(action, value);
  }
}
