// Feeder wire keys + endpoints, transcribed from pypetkitapi containers.py (StateFeeder /
// FeedState) and command.py (§9 of the spec). Detail fields live under the nested `state` object.
export const FEEDER_STATE = {
  food: 'state.food', // single-hopper food level
  food1: 'state.food1', // dual-hopper (D4S/D4SH) hopper 1
  food2: 'state.food2', // dual-hopper hopper 2
  batteryPower: 'state.batteryPower',
  batteryStatus: 'state.batteryStatus',
  charge: 'state.charge',
  desiccantLeftDays: 'state.desiccantLeftDays',
  cameraStatus: 'state.cameraStatus',
  feeding: 'state.feeding',
  eating: 'state.eating',
  bowl: 'state.bowl',
  door: 'state.door',
  errorCode: 'state.errorCode',
  errorMsg: 'state.errorMsg',
} as const;

// Endpoints that differ between legacy (feeder/feedermini) and modern feeders.
export const FEEDER_ENDPOINTS = {
  manualFeedModern: 'saveDailyFeed',
  manualFeedLegacy: 'save_dailyfeed',
  cancelFeedModern: 'cancelRealtimeFeed',
  cancelFeedLegacy: 'cancel_realtime_feed',
  desiccantResetModern: 'desiccantReset',
  desiccantResetLegacy: 'desiccant_reset',
  replenished: 'added',
  callPet: 'callPet',
  playSound: 'playSound',
} as const;

// Common feeder setting keys (updateSettings kv). Booleans are 0/1.
export const FEEDER_SETTINGS = {
  manualLock: 'manualLock', // child lock
  lightMode: 'lightMode', // indicator light
  feedSound: 'feedSound',
  volume: 'volume',
  surplusControl: 'surplusControl',
  foodNotify: 'foodNotify',
  eatNotify: 'eatNotify',
  night: 'night', // night vision (camera models)
} as const;
