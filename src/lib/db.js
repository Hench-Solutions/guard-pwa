import { openDB } from "idb";

const DB_NAME = "vimpact-gate";
const DB_VERSION = 1;
const STORE = "gatepasses";

let dbPromise;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore(STORE, { keyPath: "localId" });
        store.createIndex("by-status", "status");
        store.createIndex("by-createdAt", "createdAt");
      },
    });
  }
  return dbPromise;
}

function localId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Statuses: queued | syncing | failed. A record is removed once the server has it. */
export async function createGatePass({ photos, guardId }) {
  const db = await getDB();
  const record = {
    localId: localId(),
    guardId,
    gatePassId: null, // set when the server reserves a number, and reused on retry
    photos,
    status: "queued",
    createdAt: new Date().toISOString(),
  };
  await db.put(STORE, record);
  return record;
}

/**
 * This guard's queued passes, newest first. Phones can be shared, so one guard
 * never sees or uploads another's. Records saved before owners were stored have
 * no guardId and go to whoever is signed in.
 */
export async function listGatePasses(guardId) {
  if (guardId == null) return [];
  const db = await getDB();
  const all = await db.getAllFromIndex(STORE, "by-createdAt");
  return all
    .filter((r) => r.guardId == null || r.guardId === guardId)
    .reverse();
}

/** Returns null if the record was deleted meanwhile. */
export async function updateGatePass(localIdValue, patch) {
  const db = await getDB();
  const tx = db.transaction(STORE, "readwrite");
  const existing = await tx.store.get(localIdValue);
  const updated = existing ? { ...existing, ...patch } : null;
  if (updated) await tx.store.put(updated);
  await tx.done;
  return updated;
}

export async function deleteGatePass(localIdValue) {
  const db = await getDB();
  await db.delete(STORE, localIdValue);
}
