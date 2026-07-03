import { describe, it, expect } from 'vitest';
import * as pkg from '../src/index.js';

describe('public API surface', () => {
  it('exports the facade, base device, models, errors and helpers', () => {
    const names = [
      'LIBRARY_NAME',
      'Nodepetkit',
      'BaseDevice',
      'FeederDevice',
      'LitterDevice',
      'PurifierDevice',
      'FountainDevice',
      'UnknownDevice',
      'PetkitError',
      'PetkitAuthError',
      'PetkitApiError',
      'PetkitTransportError',
      'PetkitDeviceOfflineError',
      'deviceTypeForRoster',
      'isDualHopper',
      'hasCamera',
      'usesLegacySettings',
      'LB_COMMAND',
      'SAND_TYPE',
      'PUR_MODE',
      'FOUNTAIN_COMMAND',
      'FEEDER_SETTINGS',
      'LITTER_SETTINGS',
      'createDumper',
    ];
    for (const n of names) expect(pkg, `missing export: ${n}`).toHaveProperty(n);
    expect(pkg.LIBRARY_NAME).toBe('nodepetkit');
  });

  it('does not leak internal transport helpers', () => {
    expect(pkg).not.toHaveProperty('PetkitHttp');
    expect(pkg).not.toHaveProperty('CloudDeviceGateway');
    expect(pkg).not.toHaveProperty('login');
  });
});
