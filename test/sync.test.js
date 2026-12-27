import { beforeEach, expect, mock, test } from "bun:test";

const records = new Map();
mock.module("../src/lib/db.js", () => ({
  // Like the real one: nobody signed in, nothing listed.
  listGatePasses: async (guardId) =>
    guardId == null ? [] : [...records.values()].map((r) => ({ ...r })),
  updateGatePass: async (id, patch) => {
    if (!records.has(id)) return null;
    records.set(id, { ...records.get(id), ...patch });
    return records.get(id);
  },
  deleteGatePass: async (id) => void records.delete(id),
}));
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => mem.get(k) ?? null,
  setItem: (k, v) => mem.set(k, v),
  removeItem: (k) => mem.delete(k),
};
globalThis.window = new EventTarget();
Object.defineProperty(globalThis, "navigator", {
  value: { onLine: true },
  configurable: true,
});

let calls = [],
  duringPut = () => {},
  status = 200,
  offline = false;
globalThis.fetch = async (url, init) => {
  if (offline) throw new TypeError("no network");
  if (init.method === "PUT") {
    duringPut();
    return new Response(null, { status: 200 });
  }
  const { Mode } = JSON.parse(init.body ?? "{}");
  calls.push(Mode);
  if (status !== 200) return Response.json({}, { status });
  return Response.json({
    responseObj:
      Mode === "InitiateUpload" ?
        {
          gatePassId: 7,
          uploadUrls: [
            { uploadUrl: "http://s/1", relativePath: "/gatepass/n/1.jpg" },
          ],
        }
      : {},
  });
};
const { isLoggedIn, startSession } = await import("../src/lib/session.js");
const { resetAuthBlock, runSync } = await import("../src/lib/sync.js");
beforeEach(() => {
  calls = [];
  duringPut = () => {};
  status = 200;
  offline = false;
  records.clear();
  records.set("a", {
    localId: "a",
    guardId: 4,
    gatePassId: null,
    status: "queued",
    photos: [{ blob: new Blob(["x"]) }],
  });
  startSession({
    token: "x." + btoa(JSON.stringify({ exp: 9999999999 })) + ".y",
    guardId: 4,
  });
});

test("a queued pass is uploaded and confirmed", async () => {
  await runSync();
  expect(calls).toEqual(["InitiateUpload", "CompleteUpload"]);
  expect(records.size).toBe(0);
});

test("a pass the guard deletes while it uploads is not submitted", async () => {
  duringPut = () => records.delete("a");
  await runSync();
  expect(calls).toEqual(["InitiateUpload"]);
});

test("signing out while waiting for the upload lock uploads nothing", async () => {
  navigator.locks = {
    request: async (_name, _options, work) => {
      localStorage.removeItem("vimpact-gate:session"); // signed out meanwhile
      return work({});
    },
  };
  await expect(runSync()).resolves.toBeUndefined();
  delete navigator.locks;
  expect(calls).toEqual([]);
  expect(records.size).toBe(1);
});

test("only the server ends a sign-in, and the pass stays queued", async () => {
  const old = "x." + btoa(JSON.stringify({ exp: 1 })) + ".y";
  startSession({ token: old, guardId: 4 });
  expect(isLoggedIn()).toBe(true); // no network needed to keep working
  status = 401;
  await runSync();
  resetAuthBlock();
  expect(isLoggedIn()).toBe(false);
  expect(records.get("a").status).toBe("queued");
});

test("an unreadable picture is refused unless it is a JPEG", async () => {
  const { toUploadJpeg } = await import("../src/lib/image.js");
  const jpeg = new Blob(["x"], { type: "image/jpeg" });
  expect(await toUploadJpeg(jpeg)).toBe(jpeg);
  await expect(
    toUploadJpeg(new Blob(["x"], { type: "image/heic" })),
  ).rejects.toThrow();
});

for (const [name, down, signedIn] of [
  ["the server ends an old sign-in even with nothing queued", false, false],
  ["no network leaves an old sign-in alone", true, true],
]) {
  test(name, async () => {
    const old = "x." + btoa(JSON.stringify({ exp: 1 })) + ".y";
    startSession({ token: old, guardId: 4 });
    records.clear();
    status = 401;
    offline = down;
    await runSync();
    resetAuthBlock();
    expect(isLoggedIn()).toBe(signedIn);
  });
}
