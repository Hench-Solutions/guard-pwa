import { AuthError, fetchGatePassList, uploadGatePass } from "./api";
import { deleteGatePass, listGatePasses, updateGatePass } from "./db";
import { getSession, isLoggedIn, isSessionTokenFresh } from "./session";

// Offline queue: on start, online, and a slow interval fallback.
let syncing = false;
let authBlocked = false;

/** One uploader across every open tab, so a queued pass is never sent twice. */
function withUploadLock(work) {
  if (!navigator.locks) return work();
  return navigator.locks.request(
    "vimpact-gate:upload",
    { ifAvailable: true },
    (lock) => (lock ? work() : undefined),
  );
}

async function uploadQueue() {
  const session = getSession();
  if (!session) return; // signed out while waiting for the upload lock
  const { guardId, token } = session;
  // "syncing" is included: it is left over when a tab was closed mid-upload.
  for (const record of await listGatePasses(guardId)) {
    // Stop if someone signed out or another guard signed in.
    if (getSession()?.token !== token) return;
    // Another tab may have finished or removed it since the list was read.
    if (!(await updateGatePass(record.localId, { status: "syncing", guardId })))
      continue;
    try {
      await uploadGatePass(record, {
        token,
        onReserved: (gatePassId) =>
          updateGatePass(record.localId, { gatePassId }),
        // An empty change returns null once the record has been deleted.
        stillQueued: () => updateGatePass(record.localId, {}),
      });
      await deleteGatePass(record.localId);
    } catch (err) {
      if (err instanceof AuthError) {
        // Stays queued and syncs after the next sign-in.
        await updateGatePass(record.localId, { status: "queued" });
        authBlocked = true;
        return;
      }
      await updateGatePass(record.localId, { status: "failed" });
    }
  }
}

export async function runSync() {
  if (syncing || authBlocked || !navigator.onLine || !isLoggedIn()) return;
  syncing = true;
  try {
    // With nothing queued an old token never reaches the server, so ask it.
    // A 401 ends the session; no network leaves the guard signed in.
    if (!isSessionTokenFresh()) await fetchGatePassList().catch(() => {});
    await withUploadLock(uploadQueue);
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
  window.addEventListener("online", runSync);
  const interval = setInterval(runSync, 20000);
  return () => {
    window.removeEventListener("online", runSync);
    clearInterval(interval);
  };
}
