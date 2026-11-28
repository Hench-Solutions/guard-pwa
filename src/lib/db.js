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

/** Statuses: queued | syncing | synced | failed */
export async function createGatePass({ photos, vendorHint }) {
  const db = await getDB();
  const record = {
    localId: localId(),
    gatePassNo: null,
    photos,
    vendorHint: vendorHint || "",
    status: "queued",
    createdAt: new Date().toISOString(),
    editUsed: false,
  };
  await db.put(STORE, record);
  return record;
}

export async function listGatePasses() {
  const db = await getDB();
  const all = await db.getAllFromIndex(STORE, "by-createdAt");
  return all.reverse();
}

export async function updateGatePass(localIdValue, patch) {
  const db = await getDB();
  const existing = await db.get(STORE, localIdValue);
  if (!existing) throw new Error("Gate pass not found");
  const updated = { ...existing, ...patch };
  await db.put(STORE, updated);
  return updated;
}

export async function deleteGatePass(localIdValue) {
  const db = await getDB();
  await db.delete(STORE, localIdValue);
}

export async function countPending() {
  // Single read so a record mid-transition (queued → syncing) cannot be
  // counted twice across separate IndexedDB transactions.
  const db = await getDB();
  const all = await db.getAll(STORE);
  return all.filter(
    (g) =>
      g.status === "queued" || g.status === "failed" || g.status === "syncing",
  ).length;
}
