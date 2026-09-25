import { listGatePasses, updateGatePass, deleteGatePass } from './db';
import { AuthError, uploadGatePass } from './api';
import { isLoggedIn, isSessionTokenFresh } from './session';

// Offline queue: on start, online, and a slow interval fallback.
let syncing = false;
let authBlocked = false;

export async function runSync() {
  if (syncing || authBlocked) return;
  if (!navigator.onLine) return;
  if (!isLoggedIn() || !isSessionTokenFresh()) return;

  syncing = true;
  try {
    const all = await listGatePasses();
    const pending = all.filter((g) => g.status === 'queued' || g.status === 'failed');
    for (const record of pending) {
      await updateGatePass(record.localId, { status: 'syncing' });
      try {
        await uploadGatePass(record);
        // Drop local copy once the server has it.
        await deleteGatePass(record.localId);
      } catch (err) {
        if (err instanceof AuthError) {
          // Leave as queued — will sync after re-login. Do not spin "Retrying".
          await updateGatePass(record.localId, { status: 'queued' });
          authBlocked = true;
          return;
        }
        await updateGatePass(record.localId, { status: 'failed' });
      }
    }
  } finally {
    syncing = false;
  }
}

/** Call after a successful PIN login so pending uploads can resume. */
export function resetAuthBlock() {
  authBlocked = false;
}

export function startSyncLoop() {
  runSync();
  window.addEventListener('online', runSync);
  const interval = setInterval(runSync, 20000);
  return () => {
    window.removeEventListener('online', runSync);
    clearInterval(interval);
  };
}
