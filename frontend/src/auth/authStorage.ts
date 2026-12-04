export const AUTH_STATE_CHANGED_EVENT = "auth-state-changed";
export const AUTH_SESSION_EXPIRED_EVENT = "auth-session-expired";

export type AuthTokens = {
  token: string | null;
};

// In-memory token storage — not accessible to XSS payloads unlike localStorage.
// The companion httpOnly refresh cookie (managed by the browser) is the persistence layer.
let _token: string | null = null;

function dispatchAuthStateChanged(): void {
  window.dispatchEvent(
    new CustomEvent<AuthTokens>(AUTH_STATE_CHANGED_EVENT, {
      detail: { token: _token },
    }),
  );
}

export function getStoredAuthTokens(): AuthTokens {
  return { token: _token };
}

// Session hint: the refresh cookie is httpOnly, so the page cannot tell whether a session
// exists. Without a hint every anonymous page load tried a refresh and got a 401 (an
// error in the browser console on every page). "1" after a sign-in, "0" after a sign-out
// or a failed refresh; absent (first visit since this hint exists) means "try once".
const SESSION_HINT_KEY = "hyphagraph_session";

export function getSessionHint(): "1" | "0" | null {
  try {
    const value = localStorage.getItem(SESSION_HINT_KEY);
    return value === "1" || value === "0" ? value : null;
  } catch {
    return null;
  }
}

export function setSessionHint(active: boolean): void {
  try {
    localStorage.setItem(SESSION_HINT_KEY, active ? "1" : "0");
  } catch {
    // storage unavailable (private mode): every load tries the refresh, as before
  }
}

export function setStoredAuthTokens(token: string): void {
  _token = token;
  setSessionHint(true);
  dispatchAuthStateChanged();
}

export function updateStoredAccessToken(token: string): void {
  _token = token;
  dispatchAuthStateChanged();
}

export function clearStoredAuthTokens(): void {
  _token = null;
  setSessionHint(false);
  dispatchAuthStateChanged();
}

export function dispatchAuthSessionExpired(): void {
  window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
}
