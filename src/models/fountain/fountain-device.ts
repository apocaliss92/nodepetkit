import { BaseDevice } from '../../device/base-device.js';
import { FOUNTAIN_STATE, FOUNTAIN_SETTINGS, BLE_ENDPOINTS } from './enums.js';
import { buildBleCommand, type FountainAction } from './ble.js';

const BLE_CONNECT_ATTEMPTS = 32;
const BLE_POLL_INTERVAL_MS = 4000;
const BLE_CONNECTED = 1;

/**
 * PetKit Eversweet water fountains (W4 / W5 / CTW2 / CTW3).
 *
 * State and persistent settings (light ring, do-not-disturb, schedule) go over the
 * cloud. **Control (power/mode/pause/filter reset) is relayed over BLE** through a
 * nearby PetKit device, so it only works when a relay is on the same account/network.
 *
 * @experimental BLE control is transcribed from pypetkitapi and not hardware-verified.
 */
export class FountainDevice extends BaseDevice {
  private bleCounter = 0;

  get mode(): number | undefined {
    return this.numField(FOUNTAIN_STATE.mode);
  }
  get powered(): boolean {
    const v = this.field(FOUNTAIN_STATE.powerStatus);
    return v === 1 || v === true;
  }
  get running(): boolean {
    const v = this.field(FOUNTAIN_STATE.runStatus);
    return v === 1 || v === true;
  }
  get filterPercent(): number | undefined {
    return this.numField(FOUNTAIN_STATE.filterPercent);
  }
  get filterWarning(): boolean {
    const v = this.field(FOUNTAIN_STATE.filterWarning);
    return v === 1 || v === true;
  }
  get lackWarning(): boolean {
    const v = this.field(FOUNTAIN_STATE.lackWarning);
    return v === 1 || v === true;
  }
  get batteryPercent(): number | undefined {
    return this.numField(FOUNTAIN_STATE.batteryPercent);
  }

  private numField(path: string): number | undefined {
    const v = this.field(path);
    return v === undefined || v === null ? undefined : Number(v);
  }

  // --- Cloud settings ---------------------------------------------------------
  setLightRing(on: boolean): Promise<void> {
    return this.updateSetting({ [FOUNTAIN_SETTINGS.lampRingSwitch]: on ? 1 : 0 });
  }
  setLightBrightness(level: number): Promise<void> {
    return this.updateSetting({ [FOUNTAIN_SETTINGS.lampRingBrightness]: level });
  }
  setDoNotDisturb(on: boolean): Promise<void> {
    return this.updateSetting({ [FOUNTAIN_SETTINGS.noDisturbingSwitch]: on ? 1 : 0 });
  }
  setSetting(setting: Record<string, unknown>): Promise<void> {
    return this.updateSetting(setting);
  }

  // --- BLE relay control (experimental) ---------------------------------------
  /** Power the fountain on / off over BLE. */
  powerOn(): Promise<void> {
    return this.bleControl('POWER_ON');
  }
  powerOff(): Promise<void> {
    return this.bleControl('POWER_OFF');
  }
  /** Pause / resume the pump. */
  pause(): Promise<void> {
    return this.bleControl('PAUSE');
  }
  resume(): Promise<void> {
    return this.bleControl('CONTINUE');
  }
  /** Switch pump mode. */
  setNormalMode(): Promise<void> {
    return this.bleControl('MODE_NORMAL');
  }
  setSmartMode(): Promise<void> {
    return this.bleControl('MODE_SMART');
  }
  /** Reset the filter "days remaining" counter. */
  resetFilter(): Promise<void> {
    return this.bleControl('RESET_FILTER');
  }

  /**
   * Run the full BLE relay handshake and send one command frame:
   * `ble/connect` → poll until connected → `ble/controlDevice` → `ble/cancel`.
   */
  async bleControl(
    action: FountainAction,
    sleep: (ms: number) => Promise<void> = defaultSleep,
  ): Promise<void> {
    const base = this.bleBase();
    const connectRes = (await this.rawRequest(BLE_ENDPOINTS.connect, base)) as
      { state?: number } | undefined;
    if (connectRes?.state !== 1) throw new Error('BLE relay connect refused (no relay in range?)');

    let connected = false;
    for (let i = 0; i < BLE_CONNECT_ATTEMPTS; i++) {
      const poll = await this.rawRequest(BLE_ENDPOINTS.poll, base);
      if (Number(poll) === BLE_CONNECTED) {
        connected = true;
        break;
      }
      await sleep(BLE_POLL_INTERVAL_MS);
    }
    if (!connected) throw new Error('BLE relay did not reach connected state');

    const { cmd, data } = buildBleCommand(action, this.nextCounter());
    try {
      const ctrl = await this.rawRequest(BLE_ENDPOINTS.controlDevice, { ...base, cmd, data });
      if (Number(ctrl) !== 1) throw new Error(`BLE controlDevice failed for ${action}`);
    } finally {
      await this.rawRequest(BLE_ENDPOINTS.cancel, base);
    }
  }

  private bleBase(): Record<string, unknown> {
    return {
      bleId: this.id,
      type: this.deviceType,
      mac: String(this.field('mac') ?? this.info.raw.mac ?? ''),
    };
  }
  private nextCounter(): number {
    this.bleCounter = (this.bleCounter + 1) & 0xff;
    return this.bleCounter;
  }
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
