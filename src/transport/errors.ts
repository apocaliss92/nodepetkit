export class PetkitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PetkitError';
  }
}
export class PetkitAuthError extends PetkitError {
  constructor(message: string) {
    super(message);
    this.name = 'PetkitAuthError';
  }
}
export class PetkitApiError extends PetkitError {
  /** PetKit application-level error code (from the `error.code` field), when available. */
  readonly code?: number;
  constructor(message: string, code?: number) {
    super(message);
    this.name = 'PetkitApiError';
    this.code = code;
  }
}
export class PetkitTransportError extends PetkitError {
  constructor(message: string) {
    super(message);
    this.name = 'PetkitTransportError';
  }
}
export class PetkitDeviceOfflineError extends PetkitError {
  constructor(message: string) {
    super(message);
    this.name = 'PetkitDeviceOfflineError';
  }
}
