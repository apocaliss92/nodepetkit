// Device-type routing, transcribed from pypetkitapi const.py grouping sets (§6 of the spec).
export type DeviceType = 'feeder' | 'litter' | 'fountain' | 'purifier' | 'unknown';

const FEEDERS = new Set(['feeder', 'feedermini', 'd3', 'd4', 'd4s', 'd4h', 'd4sh']);
const LITTER = new Set(['t3', 't4', 't5', 't6', 't7']);
const FOUNTAINS = new Set(['w4', 'w5', 'ctw2', 'ctw3']);
const PURIFIERS = new Set(['k2', 'k3']);

const DUAL_HOPPER = new Set(['d4s', 'd4sh']);
const CAMERA = new Set(['d4h', 'd4sh', 't5', 't6', 't7']);
// "Old" models route settings via `update` instead of `updateSettings` (command.py:178).
const OLD_SETTINGS = new Set(['feedermini', 'k3']);

function key(deviceType: string): string {
  return (deviceType ?? '').trim().toLowerCase();
}

/** Map a PetKit `deviceType` string (e.g. `d4s`, `t4`, `w5`) to its device family. */
export function deviceTypeForRoster(deviceType: string, _model?: string): DeviceType {
  const k = key(deviceType);
  if (FEEDERS.has(k)) return 'feeder';
  if (LITTER.has(k)) return 'litter';
  if (FOUNTAINS.has(k)) return 'fountain';
  if (PURIFIERS.has(k)) return 'purifier';
  return 'unknown';
}

/** True for dual-hopper feeders (Gemini D4S / D4SH) which use `amount1`/`amount2`. */
export function isDualHopper(deviceType: string): boolean {
  return DUAL_HOPPER.has(key(deviceType));
}

/** True for models with an onboard camera. */
export function hasCamera(deviceType: string): boolean {
  return CAMERA.has(key(deviceType));
}

/** True for legacy models whose settings endpoint is `update`, not `updateSettings`. */
export function usesLegacySettings(deviceType: string): boolean {
  return OLD_SETTINGS.has(key(deviceType));
}
