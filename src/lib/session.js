// Only the JWT is stored; PIN is never kept on device.
const SESSION_KEY = 'vimpact-gate:session';

export function getSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function startSession({ token, guardId, mobile, name, gate }) {
  const session = { token, guardId, mobile, name, gate, loggedInAt: new Date().toISOString() };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function isLoggedIn() {
  return !!getSession()?.token;
}

export function authHeader() {
  const session = getSession();
  return session?.token ? { Authorization: `Bearer ${session.token}` } : {};
}
