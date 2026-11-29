import { toUploadJpeg } from "./image";
import { expireSession, getSession } from "./session";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export class AuthError extends Error {
  constructor(message = "Session expired. Please log in again.") {
    super(message);
    this.name = "AuthError";
  }
}

/** Server paths are "/gatepass/{no}/{file}"; absolute URLs pass through. */
export function resolvePhotoUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}

async function fetchOrExplain(url, init) {
  try {
    return await fetch(url, init);
  } catch {
    throw new Error(
      "Cannot reach the server. Check your connection and try again.",
    );
  }
}

/**
 * One API call. A body is sent as JSON. With `token`, a 401 or 403 means this
 * phone may no longer act as the guard, so the session ends.
 */
async function request(path, { body, token } = {}) {
  const res = await fetchOrExplain(`${API_BASE}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  if (res.status === 204) return [];
  const data = await res.json().catch(() => null);
  const message =
    data?.errorObj?.[0]?.errorMessage ||
    "Something went wrong. Please try again.";
  if (res.status === 401 || (token && res.status === 403)) {
    // Only end the session that made the call, not a newer one.
    if (token && getSession()?.token === token) expireSession(message);
    throw new AuthError(message);
  }
  if (!res.ok || !data) throw new Error(message);
  return data.responseObj;
}

const asGuard = (path, body, token = getSession()?.token) =>
  request(path, { body, token });

const authAction = (Mode, fields) =>
  request("/v1/Auth", { body: { Mode, ...fields } });

export const validateMobile = (mobile) =>
  authAction("ValidateMobile", { Mobile: mobile });
export const setPin = (mobile, pin) =>
  authAction("SetPin", { Mobile: mobile, Pin: pin });
export const verifyPin = (mobile, pin) =>
  authAction("VerifyPin", { Mobile: mobile, Pin: pin });

/**
 * Send one queued pass: reserve a number, put the photos straight into storage,
 * then confirm. The server shows the pass only after the confirmation.
 * `onReserved` saves the pass id so a retry reuses it. If `stillQueued` is false
 * after the photos are up, the guard deleted the pass, so it is not confirmed.
 */
export async function uploadGatePass(
  record,
  { token, onReserved, stillQueued },
) {
  if (!record.photos?.length) throw new Error("No photos to upload.");
  const blobs = await Promise.all(
    record.photos.map((p) => toUploadJpeg(p.blob)),
  );
  const gatePass = (body) => asGuard("/v1/GatePass", body, token);

  const reserved = await gatePass({
    Mode: "InitiateUpload",
    PhotoCount: blobs.length,
    GatePassId: record.gatePassId ?? undefined,
  });
  if (reserved.alreadySubmitted) return;
  const { gatePassId, uploadUrls } = reserved;
  await onReserved(gatePassId);
  if (uploadUrls?.length !== blobs.length) {
    throw new Error("Server returned incomplete upload URLs.");
  }

  await Promise.all(
    uploadUrls.map(async ({ uploadUrl }, i) => {
      const put = await fetchOrExplain(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/jpeg" },
        body: blobs[i],
      });
      if (!put.ok) {
        throw new Error(`Photo upload failed with status ${put.status}`);
      }
    }),
  );

  if (!(await stillQueued())) return;

  await gatePass({
    Mode: "CompleteUpload",
    GatePassId: gatePassId,
    Photos: uploadUrls.map(({ relativePath }) => ({ relativePath })),
  });
}

export const fetchGatePassList = () => asGuard("/v1/GatePass/list");

export async function fetchGatePassPhotos(gatePassId) {
  const photos = await asGuard(`/v1/GatePass/${gatePassId}/photos`);
  return photos.map((p) => ({
    photoId: p.photoId,
    url: resolvePhotoUrl(p.url),
  }));
}

export const deleteGatePassPhoto = (gatePassId, photoId) =>
  asGuard("/v1/GatePass", {
    Mode: "DeletePhoto",
    GatePassId: gatePassId,
    PhotoId: photoId,
  });

export const deleteGatePassRemote = (gatePassId) =>
  asGuard("/v1/GatePass", { Mode: "Delete", GatePassId: gatePassId });
