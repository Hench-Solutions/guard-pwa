// Only the JWT is stored; PIN is never kept on device.
const SESSION_KEY = "vimpact-gate:session";
export const AUTH_EXPIRED_EVENT = "vimpact-gate:auth-expired";

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null; // damaged value: treat as signed out
  }
}

export function startSession({ token, guardId, mobile, name, gate }) {
  const session = {
    token,
    guardId,
    mobile,
    name,
    gate,
    loggedInAt: new Date().toISOString(),
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

/** Clear session and notify the app to route to login (idempotent). */
export function expireSession(
  reason = "Session expired. Please log in again.",
) {
  if (!getSession()?.token) return;
  clearSession();
  window.dispatchEvent(
    new CustomEvent(AUTH_EXPIRED_EVENT, { detail: { reason } }),
  );
}

/** Signed in with a guard id and an unexpired token. The API does the real check. */
export function isLoggedIn() {
  const session = getSession();
  return !!session?.token && session.guardId != null;
}

/** True when JWT `exp` is missing or still in the future (skew: 30s). */
export function isSessionTokenFresh() {
  const token = getSession()?.token;
  if (!token) return false;
  try {
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    );
    if (!payload?.exp) return true;
    return payload.exp * 1000 > Date.now() + 30_000;
  } catch {
    return false;
  }
}
