// Litter-box command + state constants from pypetkitapi command.py (LBCommand, DeviceAction)
// and containers.py (StateLitter), §8 of the spec.

/** Litter-box operation codes carried as the `controlDevice` payload value. */
export const LB_COMMAND = {
  CLEANING: 0,
  DUMPING: 1,
  ODOR_REMOVAL: 2,
  RESETTING: 3,
  LEVELING: 4,
  CALIBRATING: 5,
  RESET_DEODOR: 6,
  LIGHT: 7,
  RESET_N50_DEODOR: 8,
  MAINTENANCE: 9,
  RESET_N60_DEODOR: 10,
} as const;

/** `controlDevice` action keys (the dict key; its prefix becomes the `type` field). */
export const LB_ACTION = {
  START: 'start_action',
  STOP: 'stop_action',
  CONTINUE: 'continue_action',
  END: 'end_action',
  MODE: 'mode_action',
  POWER: 'power_action',
} as const;

export const LITTER_STATE = {
  boxFull: 'boxFull',
  boxState: 'boxState',
  sandPercent: 'sandPercent',
  sandLack: 'sandLack',
  sandType: 'sandType',
  liquidLack: 'liquidLack',
  deodorantLeftDays: 'deodorantLeftDays',
  errorCode: 'errorCode',
  errorMsg: 'errorMsg',
  battery: 'battery',
  power: 'power',
  usedTimes: 'usedTimes',
} as const;

/** `sandType` values (LITTER_TYPE_OPT). */
export const SAND_TYPE = { BENTONITE: 1, TOFU: 2, MIXED: 3 } as const;

export const LITTER_SETTINGS = {
  autoWork: 'autoWork',
  autoSpray: 'autoSpray',
  avoidRepeat: 'avoidRepeat',
  autoIntervalMin: 'autoIntervalMin',
  manualLock: 'manualLock',
  lightMode: 'lightMode',
  sandType: 'sandType',
} as const;

/** Dedicated N50 deodorant-reset endpoint (not controlDevice). */
export const LITTER_ENDPOINTS = { deodorantReset: 'deodorantReset' } as const;
