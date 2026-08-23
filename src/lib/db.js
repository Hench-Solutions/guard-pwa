import { openDB } from 'idb';

// Single local database for everything the guard captures. This is the
// offline queue: a gate pass exists here the instant it's saved, whether
// or not the device has signal. Syncing to the middleware only ever
// updates records that already exist here — it never gates creation.

const DB_NAME = 'vimpact-gate';
const DB_VERSION = 1;
const STORE = 'gatepasses';

let dbPromise;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore(STORE, { keyPath: 'localId' });
        store.createIndex('by-status', 'status');
        store.createIndex('by-createdAt', 'createdAt');
      },
    });
  }
  return dbPromise;
}

function localId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Statuses:
 *  queued    - saved on device, not yet sent to the middleware
 *  syncing   - upload in flight
 *  synced    - middleware has it and issued a real Gate Pass No.
 *  failed    - upload attempted and failed; will retry
 */
export async function createGatePass({ photos, vendorHint }) {
  const db = await getDB();
  const record = {
    localId: localId(),
    gatePassNo: null, // assigned by the middleware on sync
    photos, // array of { blob, takenAt }
    vendorHint: vendorHint || '',
    status: 'queued',
    createdAt: new Date().toISOString(),
    editUsed: false,
  };
  await db.put(STORE, record);
  return record;
}

export async function listGatePasses() {
  const db = await getDB();
  const all = await db.getAllFromIndex(STORE, 'by-createdAt');
  return all.reverse(); // newest first
}

export async function getGatePass(localIdValue) {
  const db = await getDB();
  return db.get(STORE, localIdValue);
}

export async function updateGatePass(localIdValue, patch) {
  const db = await getDB();
  const existing = await db.get(STORE, localIdValue);
  if (!existing) throw new Error('Gate pass not found');
  const updated = { ...existing, ...patch };
  await db.put(STORE, updated);
  return updated;
}

export async function deleteGatePass(localIdValue) {
  const db = await getDB();
  await db.delete(STORE, localIdValue);
}

export async function countPending() {
  const db = await getDB();
  const queued = await db.getAllFromIndex(STORE, 'by-status', 'queued');
  const failed = await db.getAllFromIndex(STORE, 'by-status', 'failed');
  const syncing = await db.getAllFromIndex(STORE, 'by-status', 'syncing');
  return queued.length + failed.length + syncing.length;
}
