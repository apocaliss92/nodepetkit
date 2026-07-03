/** Normalized device descriptor returned by device discovery. */
export interface PetkitDeviceInfo {
  /** PetKit device id (numeric on the wire, kept as string here). */
  id: string;
  /** Device type string as reported by the roster, e.g. `Feeder`, `T4`, `W5`. */
  deviceType: string;
  /** Model/sub-model string when available (e.g. `d4s`, `t4`). */
  model: string;
  /** Friendly name set by the user in the PetKit app. */
  name: string;
  /** Owning family/group id. */
  groupId: string;
  /** Online flag (best-effort; PetKit reports this per-device in detail payloads). */
  online: boolean;
  /** Raw roster entry, untouched, for advanced/diagnostic use. */
  raw: Record<string, unknown>;
}

/** Free-form device state map (wire keys → values). */
export type DeviceState = Record<string, unknown>;
