import { TypedEmitter } from '../transport/typed-emitter.js';
import type { PetkitDeviceInfo, DeviceState } from '../cloud/types.js';
import { deviceTypeForRoster } from './capability.js';

/**
 * Transport contract a device uses to talk to the PetKit cloud.
 *
 * PetKit has no realtime push channel in the classic REST API (unlike Dreo's
 * WebSocket): state is polled and commands are POSTed. The facade injects a
 * concrete implementation bound to the authenticated HTTP client + region gateway.
 */
export interface DeviceGateway {
  /** Fetch the device detail object (`{deviceType}/device_detail` or `deviceData`). */
  fetchDetail(info: PetkitDeviceInfo): Promise<DeviceState>;
  /** Change persistent settings (`updateSettings`, `kv=JSON`). */
  updateSettings(info: PetkitDeviceInfo, setting: Record<string, unknown>): Promise<void>;
  /** Transient action (`controlDevice`, `kv=JSON`, `type` from the action prefix). */
  controlDevice(info: PetkitDeviceInfo, action: string, value: unknown): Promise<void>;
  /** Escape hatch for device-specific endpoints (feeder `saveDailyFeed`, `deodorantReset`, …). */
  request(
    info: PetkitDeviceInfo,
    endpoint: string,
    form: Record<string, unknown>,
  ): Promise<unknown>;
  /** Call a non device-prefixed endpoint (`ble/connect`, `ble/controlDevice`, …). */
  raw(endpoint: string, form: Record<string, unknown>): Promise<unknown>;
}

export interface BaseDeviceEvents extends Record<string, unknown> {
  stateChanged: { changed: Record<string, unknown> };
}

export class BaseDevice extends TypedEmitter<BaseDeviceEvents> {
  private readonly _state: DeviceState = {};
  constructor(
    protected readonly info: PetkitDeviceInfo,
    protected readonly gateway: DeviceGateway,
  ) {
    super();
  }

  get id(): string {
    return this.info.id;
  }
  get deviceType(): string {
    return this.info.deviceType;
  }
  get model(): string {
    return this.info.model;
  }
  get name(): string {
    return this.info.name;
  }
  get groupId(): string {
    return this.info.groupId;
  }
  get type(): string {
    return deviceTypeForRoster(this.info.deviceType, this.info.model);
  }
  get state(): Readonly<DeviceState> {
    return this._state;
  }

  get online(): boolean {
    // Prefer a freshly-polled state flag; fall back to the roster hint.
    const v = this._state.online ?? this._state.pim;
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    return this.info.online;
  }

  /** Merge a (possibly partial) state map, emitting `stateChanged` for real changes. */
  ingestState(partial: DeviceState): void {
    const changed: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(partial)) {
      if (v !== undefined && this._state[k] !== v) {
        this._state[k] = v;
        changed[k] = v;
      }
    }
    if (Object.keys(changed).length > 0) this.emit('stateChanged', { changed });
  }

  /** Poll the cloud once and merge the device detail into local state. */
  async refresh(): Promise<void> {
    const next = await this.gateway.fetchDetail(this.info);
    this.ingestState(next);
  }

  /**
   * Read a nested field from the device detail using a dot-path
   * (e.g. `state.food`, `state.batteryPower`). Returns `undefined` if any hop is missing.
   */
  protected field<T = unknown>(path: string): T | undefined {
    let cur: unknown = this._state;
    for (const seg of path.split('.')) {
      if (cur && typeof cur === 'object' && seg in (cur as Record<string, unknown>)) {
        cur = (cur as Record<string, unknown>)[seg];
      } else {
        return undefined;
      }
    }
    return cur as T;
  }

  protected updateSetting(setting: Record<string, unknown>): Promise<void> {
    return this.gateway.updateSettings(this.info, setting);
  }
  protected control(action: string, value: unknown): Promise<void> {
    return this.gateway.controlDevice(this.info, action, value);
  }
  protected request(endpoint: string, form: Record<string, unknown>): Promise<unknown> {
    return this.gateway.request(this.info, endpoint, form);
  }
  protected rawRequest(endpoint: string, form: Record<string, unknown>): Promise<unknown> {
    return this.gateway.raw(endpoint, form);
  }
}
