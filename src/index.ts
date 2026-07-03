// Public API surface of nodepetkit. Internals (PetkitHttp, CloudDeviceGateway, crypto,
// login helpers) stay private to keep the published surface small and stable.

export { LIBRARY_NAME } from './support/version.js';

// Errors + core types
export {
  PetkitError,
  PetkitAuthError,
  PetkitApiError,
  PetkitTransportError,
  PetkitDeviceOfflineError,
} from './transport/errors.js';
export type { PetkitDeviceInfo, DeviceState } from './cloud/types.js';
export type { PetkitSession } from './auth/session.js';

// Facade
export { Nodepetkit } from './api/nodepetkit.js';
export type { NodepetkitDeps } from './api/nodepetkit.js';
export type { NodepetkitOptions, PetkitCredentials } from './api/types.js';

// Base device + capability
export { BaseDevice } from './device/base-device.js';
export type { BaseDeviceEvents, DeviceGateway } from './device/base-device.js';
export {
  deviceTypeForRoster,
  isDualHopper,
  hasCamera,
  usesLegacySettings,
} from './device/capability.js';
export type { DeviceType } from './device/capability.js';

// Device models
export { FeederDevice } from './models/feeder/feeder-device.js';
export { FEEDER_STATE, FEEDER_SETTINGS } from './models/feeder/enums.js';
export { LitterDevice } from './models/litter/litter-device.js';
export { LB_COMMAND, SAND_TYPE, LITTER_SETTINGS } from './models/litter/enums.js';
export { PurifierDevice } from './models/purifier/purifier-device.js';
export { PUR_MODE } from './models/purifier/enums.js';
export { FountainDevice } from './models/fountain/fountain-device.js';
export { FOUNTAIN_COMMAND } from './models/fountain/ble.js';
export type { FountainAction } from './models/fountain/ble.js';
export { UnknownDevice } from './models/unknown/unknown-device.js';

// Diagnostics
export { createDumper } from './diagnostics/dumper.js';
export type { DeviceDump, DumperOptions } from './diagnostics/dumper.js';
