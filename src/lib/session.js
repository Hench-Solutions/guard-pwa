// PIN is set once on first login and kept on-device only — the mobile
// number is the identity the middleware validated; the PIN is just a
// local lock on this specific phone. There is no "forgot PIN" flow yet:
// re-provisioning a lost/replaced phone is an office-side action.

const SESSION_KEY = 'vimpact-gate:session';

export function getSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function startSession({ mobile, name, gate, pin }) {
  const session = { mobile, name, gate, pin, loggedInAt: new Date().toISOString() };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function verifyPin(pin) {
  const session = getSession();
  return !!session && session.pin === pin;
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function isLoggedIn() {
  return !!getSession();
}
