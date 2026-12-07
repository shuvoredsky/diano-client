/**
 * In-memory access token store.
 * Access tokens are NEVER persisted to localStorage, sessionStorage, or non-HttpOnly cookies.
 */
let inMemoryAccessToken: string | null = null;

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  const normalized = token?.trim() || null;
  inMemoryAccessToken = normalized;
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null;
}

export function hasAccessToken(): boolean {
  return inMemoryAccessToken !== null;
}
