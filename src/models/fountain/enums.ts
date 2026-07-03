// Water-fountain state/setting keys from pypetkitapi containers.py (WaterFountain), §10.1.
export const FOUNTAIN_STATE = {
  mode: 'mode',
  powerStatus: 'status.powerStatus',
  runStatus: 'status.runStatus',
  filterPercent: 'filterPercent',
  filterWarning: 'filterWarning',
  lackWarning: 'lackWarning',
  todayCleanWater: 'todayCleanWater',
  batteryPercent: 'electricity.batteryPercent',
  lowBattery: 'lowBattery',
} as const;

export const FOUNTAIN_SETTINGS = {
  lampRingSwitch: 'lampRingSwitch',
  lampRingBrightness: 'lampRingBrightness',
  noDisturbingSwitch: 'noDisturbingSwitch',
  smartWorkingTime: 'smartWorkingTime',
  smartSleepTime: 'smartSleepTime',
} as const;

// BLE relay endpoints (top-level, NOT device-prefixed) — bluetooth.py.
export const BLE_ENDPOINTS = {
  ownSupportBleDevices: 'ble/ownSupportBleDevices',
  connect: 'ble/connect',
  poll: 'ble/poll',
  controlDevice: 'ble/controlDevice',
  cancel: 'ble/cancel',
} as const;
