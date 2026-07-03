import { BaseDevice } from '../../device/base-device.js';
import { isDualHopper, usesLegacySettings } from '../../device/capability.js';
import { yyyymmdd } from '../../transport/crypto.js';
import { FEEDER_STATE, FEEDER_ENDPOINTS, FEEDER_SETTINGS } from './enums.js';

/**
 * PetKit feeders: Fresh Element / Mini / D3 / D4 / D4S (Gemini) / D4H / D4SH.
 *
 * Manual-feed and maintenance endpoints differ between legacy (`feeder`,
 * `feedermini`) and modern models; the device picks the right one from its type.
 * Feeder endpoints take `deviceId` (not `id`) in the form body.
 */
export class FeederDevice extends BaseDevice {
  private get legacy(): boolean {
    return usesLegacySettings(this.deviceType) || this.deviceType === 'feeder';
  }

  get food(): number | undefined {
    return this.numField(FEEDER_STATE.food);
  }
  get food1(): number | undefined {
    return this.numField(FEEDER_STATE.food1);
  }
  get food2(): number | undefined {
    return this.numField(FEEDER_STATE.food2);
  }
  get batteryPower(): number | undefined {
    return this.numField(FEEDER_STATE.batteryPower);
  }
  get desiccantLeftDays(): number | undefined {
    return this.numField(FEEDER_STATE.desiccantLeftDays);
  }
  get feeding(): boolean {
    return this.field(FEEDER_STATE.feeding) === 1 || this.field(FEEDER_STATE.feeding) === true;
  }
  get errorCode(): number | undefined {
    return this.numField(FEEDER_STATE.errorCode);
  }
  get isDualHopper(): boolean {
    return isDualHopper(this.deviceType);
  }

  private numField(path: string): number | undefined {
    const v = this.field(path);
    return v === undefined || v === null ? undefined : Number(v);
  }

  /**
   * Dispense food now. Single-hopper feeders take `grams`; dual-hopper feeders
   * (D4S/D4SH) accept `{ hopper1, hopper2 }` to target one or both hoppers.
   */
  async feed(amount: number | { hopper1?: number; hopper2?: number }): Promise<void> {
    const endpoint = this.legacy
      ? FEEDER_ENDPOINTS.manualFeedLegacy
      : FEEDER_ENDPOINTS.manualFeedModern;
    const base = { day: yyyymmdd(), deviceId: this.id, name: '', time: '-1' };
    let extra: Record<string, unknown>;
    if (typeof amount === 'number') {
      extra = this.isDualHopper ? { amount1: amount } : { amount };
    } else {
      extra = {};
      if (amount.hopper1 !== undefined) extra.amount1 = amount.hopper1;
      if (amount.hopper2 !== undefined) extra.amount2 = amount.hopper2;
    }
    await this.request(endpoint, { ...base, ...extra });
  }

  /** Cancel an in-progress manual feed. */
  async cancelFeed(): Promise<void> {
    const endpoint =
      this.deviceType === 'feeder'
        ? FEEDER_ENDPOINTS.cancelFeedLegacy
        : FEEDER_ENDPOINTS.cancelFeedModern;
    await this.request(endpoint, { day: yyyymmdd(), deviceId: this.id });
  }

  /** Reset the desiccant "days remaining" counter after replacing it. */
  async resetDesiccant(): Promise<void> {
    const endpoint = this.legacy
      ? FEEDER_ENDPOINTS.desiccantResetLegacy
      : FEEDER_ENDPOINTS.desiccantResetModern;
    await this.request(endpoint, { deviceId: this.id });
  }

  /** Mark a hopper as refilled (D4H/D4S/D4SH). */
  async markFoodReplenished(): Promise<void> {
    await this.request(FEEDER_ENDPOINTS.replenished, { deviceId: this.id, noRemind: '3' });
  }

  /** Call the pet with the recorded prompt (D3 only). */
  async callPet(): Promise<void> {
    await this.request(FEEDER_ENDPOINTS.callPet, { deviceId: this.id });
  }

  /** Play a stored sound by id (D3 / D4H / D4SH). */
  async playSound(soundId: number): Promise<void> {
    await this.request(FEEDER_ENDPOINTS.playSound, { soundId, deviceId: this.id });
  }

  setChildLock(on: boolean): Promise<void> {
    return this.updateSetting({ [FEEDER_SETTINGS.manualLock]: on ? 1 : 0 });
  }
  setIndicatorLight(on: boolean): Promise<void> {
    return this.updateSetting({ [FEEDER_SETTINGS.lightMode]: on ? 1 : 0 });
  }
  setFeedSound(on: boolean): Promise<void> {
    return this.updateSetting({ [FEEDER_SETTINGS.feedSound]: on ? 1 : 0 });
  }
  setVolume(level: number): Promise<void> {
    return this.updateSetting({ [FEEDER_SETTINGS.volume]: level });
  }
  /** Apply any raw setting map (`updateSettings kv`) for keys not wrapped above. */
  setSetting(setting: Record<string, unknown>): Promise<void> {
    return this.updateSetting(setting);
  }
}
