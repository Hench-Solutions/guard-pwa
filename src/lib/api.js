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

// The whole Auth flow is one endpoint on the server too, dispatched by Mode.
function postAuthAction(mode, fields) {
  return postJson('/v1/Auth', { Mode: mode, ...fields });
}

export async function validateMobile(mobile) {
  // -> { guardId, name, gateName, hasPin }
  return postAuthAction('ValidateMobile', { Mobile: mobile });
}

export async function setPin(mobile, pin) {
  // -> { token, guardId, name, gateName }
  return postAuthAction('SetPin', { Mobile: mobile, Pin: pin });
}

export async function verifyPin(mobile, pin) {
  // -> { token, guardId, name, gateName }
  return postAuthAction('VerifyPin', { Mobile: mobile, Pin: pin });
}

// The whole write surface (Add/Delete/DeletePhoto) is one endpoint on the
// server, dispatched by a Mode field - this is the one place that builds
// that form and posts it, so nothing else needs to know that's how it works.
async function postGatePassAction(mode, fields = {}) {
  const form = new FormData();
  form.append('Mode', mode);
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    form.append(key, value);
  }

  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass`, {
      method: 'POST',
      headers: { ...authHeader() }, // no Content-Type - the browser sets the multipart boundary
      body: form,
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  return unwrap(res);
}

export async function uploadGatePass(record) {
  // record.photos is [{ url, blob }] - blob is the real File captured by
  // the camera/gallery input, sent as-is; the server assigns the real
  // Gate Pass No. (ddMMyy + daily counter), we never generate it locally.
  const form = new FormData();
  form.append('Mode', 'Add');
  record.photos.forEach((photo, i) => {
    form.append('Photos', photo.blob, `page-${i + 1}.jpg`);
  });

  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass`, {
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
  return postGatePassAction('DeletePhoto', { GatePassId: gatePassId, PhotoId: photoId });
}

export async function deleteGatePassRemote(gatePassId) {
  return postGatePassAction('Delete', { GatePassId: gatePassId });
}
