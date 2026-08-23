// Everything that eventually talks to the real middleware lives behind
// this one module. Right now it's mocked locally so the PWA can be built
// and tested end-to-end before the middleware API exists — swapping a
// mock function here for a real fetch() is the only change needed later.
// Nothing outside this file should know or care which one it's talking to.

const ACCOUNTS_KEY = 'vimpact-gate:provisioned-accounts';
const GATE_COUNTER_KEY = 'vimpact-gate:mock-counter';

// Seed accounts stand in for "created by the middleware beforehand."
// In production these rows don't exist on the device at all — this call
// becomes a real POST /auth/validate-mobile.
const SEED_ACCOUNTS = [
  { mobile: '9800000114', name: 'Ramesh', gate: 'Gate 1' },
  { mobile: '9800000229', name: 'Suresh', gate: 'Gate 2' },
];

function seedAccountsOnce() {
  if (!localStorage.getItem(ACCOUNTS_KEY)) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(SEED_ACCOUNTS));
  }
}

export async function validateMobile(mobile) {
  seedAccountsOnce();
  const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY));
  await delay(300);
  const account = accounts.find((a) => a.mobile === mobile);
  if (!account) {
    throw new Error('This mobile number is not registered. Ask your office to add it.');
  }
  return account;
}

export async function uploadGatePass(record) {
  // Simulates the real submit-and-get-a-number call. A flaky connection
  // is the normal case here, not the exception, so failure is expected
  // and the caller (sync queue) must be able to retry safely.
  await delay(600 + Math.random() * 900);
  if (Math.random() < 0.15) {
    throw new Error('Upload failed, will retry');
  }
  const next = Number(localStorage.getItem(GATE_COUNTER_KEY) || '800') + 1;
  localStorage.setItem(GATE_COUNTER_KEY, String(next));
  const year = new Date().getFullYear();
  return { gatePassNo: `GE-${year}-${String(next).padStart(4, '0')}` };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
