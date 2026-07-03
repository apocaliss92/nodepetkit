export interface NodepetkitOptions {
  /**
   * Region name or ISO id (e.g. `us`, `de`, `united_states`, `china`). Resolved to a
   * gateway via the passport server at login. Defaults to `DE` (PetKit's own default).
   */
  region?: string;
  /** IANA timezone for request headers and login (default `Europe/Berlin`). */
  timezone?: string;
}

export type PetkitCredentials =
  { email: string; password: string } | { token: string; region: string; gateway?: string };
