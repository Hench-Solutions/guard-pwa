// Everything that talks to the real middleware (VimpactCareApi) lives
// behind this one module. Nothing outside this file should know or care
// about URLs, headers, or the GenericResponse envelope shape.

import { authHeader } from './session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5280';

// Server photo paths come back as "/gatepass/{no}/{file}" (relative to
// wwwroot) - this is the one place that turns that into a loadable URL.
export function resolvePhotoUrl(relativePath) {
  return relativePath ? `${API_BASE}${relativePath}` : null;
}

async function unwrap(res) {
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const message = data?.errorObj?.[0]?.errorMessage || 'Something went wrong. Please try again.';
    throw new Error(message);
  }
  return data.responseObj;
}

async function postJson(path, body) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  return unwrap(res);
}

export async function validateMobile(mobile) {
  // -> { guardId, name, gateName, hasPin }
  return postJson('/v1/Auth/validate-mobile', { mobile });
}

export async function setPin(mobile, pin) {
  // -> { token, guardId, name, gateName }
  return postJson('/v1/Auth/set-pin', { mobile, pin });
}

export async function verifyPin(mobile, pin) {
  // -> { token, guardId, name, gateName }
  return postJson('/v1/Auth/verify-pin', { mobile, pin });
}

export async function uploadGatePass(record) {
  // record.photos is [{ url, blob }] - blob is the real File captured by
  // the camera/gallery input, sent as-is; the server assigns the real
  // Gate Pass No. (ddMMyy + daily counter), we never generate it locally.
  const form = new FormData();
  record.photos.forEach((photo, i) => {
    form.append('photos', photo.blob, `page-${i + 1}.jpg`);
  });

  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass/submit`, {
      method: 'POST',
      headers: { ...authHeader() }, // no Content-Type - the browser sets the multipart boundary
      body: form,
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }

  const result = await unwrap(res);
  return { gatePassNo: result.gatePassNo };
}

export async function fetchGatePassList() {
  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass/list`, { headers: { ...authHeader() } });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  if (res.status === 204) return [];
  return unwrap(res);
}

export async function fetchGatePassPhotos(gatePassId) {
  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass/${gatePassId}/photos`, { headers: { ...authHeader() } });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  if (res.status === 204) return [];
  const photos = await unwrap(res);
  return photos.map((p) => ({ photoId: p.photoId, url: resolvePhotoUrl(p.url) }));
}

export async function deleteGatePassPhoto(gatePassId, photoId) {
  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass/${gatePassId}/photos/${photoId}`, {
      method: 'DELETE',
      headers: { ...authHeader() },
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  return unwrap(res);
}

export async function deleteGatePassRemote(gatePassId) {
  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass/${gatePassId}`, {
      method: 'DELETE',
      headers: { ...authHeader() },
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  return unwrap(res);
}
