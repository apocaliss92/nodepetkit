import { describe, it, expect } from 'vitest';
import {
  PetkitError,
  PetkitAuthError,
  PetkitApiError,
  PetkitTransportError,
  PetkitDeviceOfflineError,
} from '../../src/transport/errors.js';

describe('errors', () => {
  it('all extend PetkitError with correct names', () => {
    expect(new PetkitAuthError('x')).toBeInstanceOf(PetkitError);
    expect(new PetkitApiError('x').name).toBe('PetkitApiError');
    expect(new PetkitTransportError('x').name).toBe('PetkitTransportError');
    expect(new PetkitDeviceOfflineError('x').name).toBe('PetkitDeviceOfflineError');
  });
  it('PetkitApiError carries an optional code', () => {
    expect(new PetkitApiError('x', 122).code).toBe(122);
    expect(new PetkitApiError('x').code).toBeUndefined();
  });
});
