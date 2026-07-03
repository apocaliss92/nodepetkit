import { BaseDevice } from '../../device/base-device.js';
import { PUR_MODE, PUR_ACTION, PURIFIER_STATE, PURIFIER_SETTINGS } from './enums.js';

/**
 * PetKit purifiers / deodorizers (K2 / K3). Power and mode are transient
 * `controlDevice` actions; the rest are `updateSettings`.
 */
export class PurifierDevice extends BaseDevice {
  get mode(): number | undefined {
    return this.numField(PURIFIER_STATE.mode);
  }
  get power(): boolean {
    return this.field(PURIFIER_STATE.power) === 1 || this.field(PURIFIER_STATE.power) === true;
  }
  get liquid(): number | undefined {
    return this.numField(PURIFIER_STATE.liquid);
  }
  get liquidLack(): boolean {
    const v = this.field(PURIFIER_STATE.liquidLack);
    return v === 1 || v === true;
  }
  get humidity(): number | undefined {
    return this.numField(PURIFIER_STATE.humidity);
  }
  get temperature(): number | undefined {
    return this.numField(PURIFIER_STATE.temp);
  }

  private numField(path: string): number | undefined {
    const v = this.field(path);
    return v === undefined || v === null ? undefined : Number(v);
  }

  setPower(on: boolean): Promise<void> {
    return this.control(PUR_ACTION.POWER, on ? 1 : 0);
  }
  /** Set fan mode: 0=Auto, 1=Silent, 2=Standard, 3=Strong (see {@link PUR_MODE}). */
  setMode(mode: number): Promise<void> {
    return this.control(PUR_ACTION.MODE, mode);
  }

  setAutoWork(on: boolean): Promise<void> {
    return this.updateSetting({ [PURIFIER_SETTINGS.autoWork]: on ? 1 : 0 });
  }
  setChildLock(on: boolean): Promise<void> {
    return this.updateSetting({ [PURIFIER_SETTINGS.manualLock]: on ? 1 : 0 });
  }
  setSetting(setting: Record<string, unknown>): Promise<void> {
    return this.updateSetting(setting);
  }
}

export { PUR_MODE };
