import { describe, it, expect } from 'vitest';
import { LIBRARY_NAME } from '../src/support/version.js';

describe('version', () => {
  it('exposes the library name', () => {
    expect(LIBRARY_NAME).toBe('nodepetkit');
  });
});
