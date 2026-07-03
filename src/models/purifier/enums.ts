// Purifier (K2/K3) constants from pypetkitapi command.py (PurMode) / containers.py, §10.3.
export const PUR_MODE = { AUTO: 0, SILENT: 1, STANDARD: 2, STRONG: 3 } as const;

export const PUR_ACTION = { POWER: 'power_action', MODE: 'mode_action' } as const;

export const PURIFIER_STATE = {
  mode: 'state.mode',
  power: 'state.power',
  liquid: 'state.liquid',
  liquidLack: 'liquidLack',
  battery: 'battery',
  humidity: 'state.humidity',
  temp: 'state.temp',
} as const;

export const PURIFIER_SETTINGS = {
  autoWork: 'autoWork',
  lightMode: 'lightMode',
  sound: 'sound',
  manualLock: 'manualLock',
} as const;
