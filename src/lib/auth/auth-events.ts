export type AuthEvent =
  | { type: 'TOKEN_REFRESHED'; token: string }
  | { type: 'SESSION_EXPIRED'; returnTo?: string };

type AuthEventListener = (event: AuthEvent) => void;

const listeners = new Set<AuthEventListener>();

export function subscribeAuthEvents(listener: AuthEventListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitTokenRefreshed(token: string): void {
  const event: AuthEvent = { type: 'TOKEN_REFRESHED', token };
  for (const listener of listeners) {
    listener(event);
  }
}

export function emitSessionExpired(returnTo?: string): void {
  const event: AuthEvent = { type: 'SESSION_EXPIRED', returnTo };
  for (const listener of listeners) {
    listener(event);
  }
}
