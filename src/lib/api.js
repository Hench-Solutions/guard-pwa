import { authHeader } from './session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/** Server paths are "/gatepass/{no}/{file}"; absolute URLs pass through. */
export function resolvePhotoUrl(relativePath) {
  if (!relativePath) return null;
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  const base = API_BASE.replace(/\/+$/, '');
  const pathPart = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  return `${base}${pathPart}`;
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

function postAuthAction(mode, fields) {
  return postJson('/v1/Auth', { Mode: mode, ...fields });
}

export async function validateMobile(mobile) {
  return postAuthAction('ValidateMobile', { Mobile: mobile });
}

export async function setPin(mobile, pin) {
  return postAuthAction('SetPin', { Mobile: mobile, Pin: pin });
}

export async function verifyPin(mobile, pin) {
  return postAuthAction('VerifyPin', { Mobile: mobile, Pin: pin });
}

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
      // Omit Content-Type so the browser sets the multipart boundary.
      headers: { ...authHeader() },
      body: form,
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  return unwrap(res);
}

export async function uploadGatePass(record) {
  // photos: [{ url, blob }]; Gate Pass No. is assigned server-side.
  const form = new FormData();
  form.append('Mode', 'Add');
  record.photos.forEach((photo, i) => {
    form.append('Photos', photo.blob, `page-${i + 1}.jpg`);
  });

  let res;
  try {
    res = await fetch(`${API_BASE}/v1/GatePass`, {
      method: 'POST',
      headers: { ...authHeader() },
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
