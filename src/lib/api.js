import { authHeader, expireSession } from "./session";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export class AuthError extends Error {
  constructor(message = "Session expired. Please log in again.") {
    super(message);
    this.name = "AuthError";
  }
}

/** Server paths are "/gatepass/{no}/{file}"; absolute URLs pass through. */
export function resolvePhotoUrl(relativePath) {
  if (!relativePath) return null;
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  const base = API_BASE.replace(/\/+$/, "");
  const pathPart = relativePath.startsWith("/")
    ? relativePath
    : `/${relativePath}`;
  return `${base}${pathPart}`;
}

function handleUnauthorized(message) {
  const msg =
    message || "Session expired. Please log in again.";
  expireSession(msg);
  throw new AuthError(msg);
}

async function unwrap(res) {
  const data = await res.json().catch(() => null);
  const message =
    data?.errorObj?.[0]?.errorMessage ||
    "Something went wrong. Please try again.";

  if (res.status === 401) {
    handleUnauthorized(message);
  }

  if (!res.ok || !data) {
    throw new Error(message);
  }
  return data.responseObj;
}

async function postJson(path, body) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Cannot reach the server. Check your connection and try again.",
    );
  }
  return unwrap(res);
}

function postAuthAction(mode, fields) {
  return postJson("/v1/Auth", { Mode: mode, ...fields });
}

export async function validateMobile(mobile) {
  return postAuthAction("ValidateMobile", { Mobile: mobile });
}

export async function setPin(mobile, pin) {
  return postAuthAction("SetPin", { Mobile: mobile, Pin: pin });
}

export async function verifyPin(mobile, pin) {
  return postAuthAction("VerifyPin", { Mobile: mobile, Pin: pin });
}

async function postGatePassAction(mode, fields = {}) {
  const form = new FormData();
  form.append("Mode", mode);
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    form.append(key, value);
  }

  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass`, {
      method: "POST",
      // Omit Content-Type so the browser sets the multipart boundary.
      headers: { ...authHeader() },
      body: form,
    });
  } catch {
    throw new Error(
      "Cannot reach the server. Check your connection and try again.",
    );
  }
  return unwrap(res);
}

/**
 * Resize and compress image using an offscreen canvas to keep uploads lightweight (<500KB)
 * while keeping document text razor sharp.
 */
export async function compressImage(blob, maxDim = 1920, quality = 0.85) {
  if (
    !blob ||
    !blob.type ||
    !blob.type.startsWith("image/") ||
    blob.type === "image/svg+xml"
  ) {
    return blob;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width <= maxDim && height <= maxDim && blob.size < 500 * 1024) {
        return resolve(blob);
      }

      if (width > height) {
        if (width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        }
      } else {
        if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (compressed) => {
          resolve(compressed || blob);
        },
        "image/jpeg",
        quality,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(blob);
    };
    img.src = url;
  });
}

export async function uploadGatePass(record) {
  const rawPhotos = record.photos || [];
  if (!rawPhotos.length) {
    throw new Error("No photos to upload.");
  }

  // 1. Compress photos on device before network transfer
  const compressedBlobs = await Promise.all(
    rawPhotos.map((p) => compressImage(p.blob)),
  );

  // 2. Direct AWS S3 Presigned Upload (bypasses serverless payload limits)
  try {
    const initRes = await fetch(`${API_BASE}/v1/GatePass`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeader(),
      },
      body: JSON.stringify({
        Mode: "InitiateUpload",
        PhotoCount: compressedBlobs.length,
      }),
    });

    if (initRes.status === 401) {
      await unwrap(initRes);
    }

    if (initRes.ok) {
      const initData = await unwrap(initRes);
      const { gatePassId, gatePassNo, uploadUrls } = initData;

      if (uploadUrls && uploadUrls.length === compressedBlobs.length) {
        // Upload each photo directly to S3 via PUT
        await Promise.all(
          uploadUrls.map(async (item, idx) => {
            const blob = compressedBlobs[idx];
            const putRes = await fetch(item.uploadUrl, {
              method: "PUT",
              headers: { "Content-Type": "image/jpeg" },
              body: blob,
            });
            if (!putRes.ok) {
              throw new Error(
                `Direct S3 upload failed with status ${putRes.status}`,
              );
            }
          }),
        );

        // Confirm completed upload with server
        const completeRes = await fetch(`${API_BASE}/v1/GatePass`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeader(),
          },
          body: JSON.stringify({
            Mode: "CompleteUpload",
            GatePassId: gatePassId,
            Photos: uploadUrls.map((u) => ({ relativePath: u.relativePath })),
          }),
        });

        await unwrap(completeRes);
        return { gatePassNo };
      }
    }
  } catch (err) {
    if (err instanceof AuthError) throw err;
    console.warn(
      "[uploadGatePass] Direct S3 upload failed, trying fallback:",
      err?.message,
    );
  }

  // 3. Fallback: multipart POST /v1/GatePass
  const form = new FormData();
  form.append("Mode", "Add");
  compressedBlobs.forEach((blob, i) => {
    form.append("Photos", blob, `page-${i + 1}.jpg`);
  });

  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass`, {
      method: "POST",
      headers: { ...authHeader() },
      body: form,
    });
  } catch {
    throw new Error(
      "Cannot reach the server. Check your connection and try again.",
    );
  }

  const result = await unwrap(res);
  return { gatePassNo: result.gatePassNo };
}

export async function fetchGatePassList() {
  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass/list`, {
      headers: { ...authHeader() },
    });
  } catch {
    throw new Error(
      "Cannot reach the server. Check your connection and try again.",
    );
  }
  if (res.status === 204) return [];
  return unwrap(res);
}

export async function fetchGatePassPhotos(gatePassId) {
  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass/${gatePassId}/photos`, {
      headers: { ...authHeader() },
    });
  } catch {
    throw new Error(
      "Cannot reach the server. Check your connection and try again.",
    );
  }
  if (res.status === 204) return [];
  const photos = await unwrap(res);
  return photos.map((p) => ({
    photoId: p.photoId,
    url: resolvePhotoUrl(p.url),
  }));
}

export async function deleteGatePassPhoto(gatePassId, photoId) {
  return postGatePassAction("DeletePhoto", {
    GatePassId: gatePassId,
    PhotoId: photoId,
  });
}

export async function deleteGatePassRemote(gatePassId) {
  return postGatePassAction("Delete", { GatePassId: gatePassId });
}
