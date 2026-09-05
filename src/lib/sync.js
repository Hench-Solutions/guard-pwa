import { listGatePasses, updateGatePass, deleteGatePass } from './db';
import { uploadGatePass } from './api';

// Offline queue: on start, online, and a slow interval fallback.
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
        // Drop local copy once the server has it.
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
