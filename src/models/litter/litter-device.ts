import { BaseDevice } from '../../device/base-device.js';
import { LB_COMMAND, LB_ACTION, LITTER_STATE, LITTER_SETTINGS, LITTER_ENDPOINTS } from './enums.js';

/**
 * PetKit litter boxes: Pura X (T3), Pura MAX (T4), and camera models T5 / T6 / T7.
 *
 * Transient actions go through `controlDevice` (`{start_action: <LBCommand>}`); the
 * N50 deodorant reset is a dedicated `deodorantReset` endpoint. Persistent options
 * (auto-clean, child lock, litter type) go through `updateSettings`.
 */
export class LitterDevice extends BaseDevice {
  get boxFull(): boolean {
    return this.boolField(LITTER_STATE.boxFull);
  }
  get sandPercent(): number | undefined {
    return this.numField(LITTER_STATE.sandPercent);
  }
  get sandLack(): boolean {
    return this.boolField(LITTER_STATE.sandLack);
  }
  get liquidLack(): boolean {
    return this.boolField(LITTER_STATE.liquidLack);
  }
  get deodorantLeftDays(): number | undefined {
    return this.numField(LITTER_STATE.deodorantLeftDays);
  }
  get errorCode(): number | undefined {
    return this.numField(LITTER_STATE.errorCode);
  }
  get battery(): number | undefined {
    return this.numField(LITTER_STATE.battery);
  }
  get usedTimes(): number | undefined {
    return this.numField(LITTER_STATE.usedTimes);
  }

  private numField(path: string): number | undefined {
    const v = this.field(path);
    return v === undefined || v === null ? undefined : Number(v);
  }
  private boolField(path: string): boolean {
    const v = this.field(path);
    return v === true || v === 1;
  }

  /** Start a cleaning cycle. */
  startCleaning(): Promise<void> {
    return this.control(LB_ACTION.START, LB_COMMAND.CLEANING);
  }
  /** Dump / empty the litter. */
  dumpLitter(): Promise<void> {
    return this.control(LB_ACTION.START, LB_COMMAND.DUMPING);
  }
  /** Run odor removal (T4 spray / T5–T7 fan). */
  removeOdor(): Promise<void> {
    return this.control(LB_ACTION.START, LB_COMMAND.ODOR_REMOVAL);
  }
  /** Level the litter surface. */
  levelLitter(): Promise<void> {
    return this.control(LB_ACTION.START, LB_COMMAND.LEVELING);
  }
  /** Reset the N60 deodorizer counter. */
  resetN60Deodorizer(): Promise<void> {
    return this.control(LB_ACTION.START, LB_COMMAND.RESET_N60_DEODOR);
  }
  /** Toggle the built-in light. */
  setLight(on: boolean): Promise<void> {
    return this.control(on ? LB_ACTION.START : LB_ACTION.END, LB_COMMAND.LIGHT);
  }
  /** Enter / exit maintenance mode. */
  setMaintenance(on: boolean): Promise<void> {
    return this.control(on ? LB_ACTION.START : LB_ACTION.END, LB_COMMAND.MAINTENANCE);
  }
  /** Power the box on / off. */
  setPower(on: boolean): Promise<void> {
    return this.control(LB_ACTION.POWER, on ? 1 : 0);
  }

  /** Stop the currently-running operation (pass the live work code). */
  stop(currentCommand: number): Promise<void> {
    return this.control(LB_ACTION.STOP, currentCommand);
  }

  /** Reset the N50 liquid deodorant (dedicated endpoint; T4/T5/T6). */
  async resetN50Deodorant(): Promise<void> {
    await this.request(LITTER_ENDPOINTS.deodorantReset, { deviceId: this.id });
  }

  setAutoClean(on: boolean): Promise<void> {
    return this.updateSetting({ [LITTER_SETTINGS.autoWork]: on ? 1 : 0 });
  }
  setChildLock(on: boolean): Promise<void> {
    return this.updateSetting({ [LITTER_SETTINGS.manualLock]: on ? 1 : 0 });
  }
  /** Set litter type: 1=Bentonite, 2=Tofu, 3=Mixed. */
  setSandType(type: number): Promise<void> {
    return this.updateSetting({ [LITTER_SETTINGS.sandType]: type });
  }
  /** Auto-clean delay interval in seconds. */
  setAutoInterval(seconds: number): Promise<void> {
    return this.updateSetting({ [LITTER_SETTINGS.autoIntervalMin]: seconds });
  }
  setSetting(setting: Record<string, unknown>): Promise<void> {
    return this.updateSetting(setting);
  }
}
