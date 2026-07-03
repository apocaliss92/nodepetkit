/** Authenticated PetKit session, plus the resolved region gateway to route calls to. */
export interface PetkitSession {
  /** Session token — sent as both `X-Session` and `F-Session`. */
  id: string;
  userId: string;
  /** Lifetime in seconds from `createdAt`. */
  expiresIn: number;
  /** ISO timestamp the session was minted (`%Y-%m-%dT%H:%M:%S.%f%z`). */
  createdAt: string;
  /** Region id (lowercased ISO country), e.g. `de`, `us`. */
  region: string;
  /** Region gateway base URL the session is bound to. */
  gateway: string;
}

/** True when the session has passed its `createdAt + expiresIn` lifetime. */
export function isSessionExpired(session: PetkitSession, now: Date = new Date()): boolean {
  const created = Date.parse(session.createdAt);
  if (Number.isNaN(created)) return false; // can't tell → assume valid, let the API 5-code us
  return now.getTime() - created >= session.expiresIn * 1000;
}
