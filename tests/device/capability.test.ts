import { describe, it, expect } from 'vitest';
import {
  deviceTypeForRoster,
  isDualHopper,
  hasCamera,
  usesLegacySettings,
} from '../../src/device/capability.js';

describe('deviceTypeForRoster', () => {
  it('routes each family', () => {
    expect(deviceTypeForRoster('d4')).toBe('feeder');
    expect(deviceTypeForRoster('D4S')).toBe('feeder');
    expect(deviceTypeForRoster('t4')).toBe('litter');
    expect(deviceTypeForRoster('w5')).toBe('fountain');
    expect(deviceTypeForRoster('ctw3')).toBe('fountain');
    expect(deviceTypeForRoster('k2')).toBe('purifier');
    expect(deviceTypeForRoster('mystery')).toBe('unknown');
    expect(deviceTypeForRoster('')).toBe('unknown');
  });
});

describe('capability helpers', () => {
  it('detects dual hopper feeders', () => {
    expect(isDualHopper('d4s')).toBe(true);
    expect(isDualHopper('d4sh')).toBe(true);
    expect(isDualHopper('d4')).toBe(false);
  });
  it('detects camera models', () => {
    expect(hasCamera('d4h')).toBe(true);
    expect(hasCamera('t6')).toBe(true);
    expect(hasCamera('d4')).toBe(false);
  });
  it('detects legacy-settings models', () => {
    expect(usesLegacySettings('feedermini')).toBe(true);
    expect(usesLegacySettings('k3')).toBe(true);
    expect(usesLegacySettings('d4')).toBe(false);
  });
});
