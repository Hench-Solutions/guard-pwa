import { listGatePasses, updateGatePass, deleteGatePass } from './db';
import { uploadGatePass } from './api';

// Runs the offline queue. Called on app start, whenever the browser
// regains connectivity, and on a slow interval as a fallback in case the
// 'online' event doesn't fire reliably on the guard's device. The guard
// never triggers this directly — there is no "retry" button by design,
// because a gate pass must never depend on someone remembering to press one.
let syncing = false;

export async function runSync() {
  if (syncing) return;
  if (!navigator.onLine) return;
  syncing = true;
  try {
    const all = await listGatePasses();
    const pending = all.filter((g) => g.status === 'queued' || g.status === 'failed');
    for (const record of pending) {
      await updateGatePass(record.localId, { status: 'syncing' });
      try {
        await uploadGatePass(record);
        // The server is now the only copy that matters - drop the local
        // record (photos included) instead of keeping it around forever
        // as dead weight. The View screen already reads synced entries
        // from the server, not from this local queue.
        await deleteGatePass(record.localId);
      } catch {
        await updateGatePass(record.localId, { status: 'failed' });
      }
    }
  } finally {
    syncing = false;
  }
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
