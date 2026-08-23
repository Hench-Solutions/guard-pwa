// Original flat illustration (not traced from any reference asset):
// a delivery truck with its rear door open, and the guard checking the
// load against paperwork before it's ever driven up to the gate. Lives
// on the Login screen's colored band, so shapes are white-on-white at
// varying opacity rather than full color — reads as a light "hero" mark,
// not a busy scene.
export default function TruckCheck() {
  return (
    <svg viewBox="0 0 300 130" width="220" height="95" role="img" aria-label="A delivery truck with its rear door open while a guard checks the load against paperwork">
      {/* ground shadow */}
      <ellipse cx="150" cy="118" rx="120" ry="7" fill="#fff" opacity="0.15" />

      {/* truck cargo box */}
      <rect x="30" y="34" width="120" height="66" rx="8" fill="#fff" opacity="0.92" />
      {/* open rear door, hinged outward */}
      <rect x="150" y="34" width="46" height="66" rx="6" fill="#fff" opacity="0.5" transform="skewY(-6)" />
      {/* boxes visible inside */}
      <rect x="46" y="58" width="26" height="26" rx="3" fill="var(--accent-dark)" opacity="0.55" />
      <rect x="78" y="50" width="26" height="34" rx="3" fill="var(--accent-dark)" opacity="0.4" />
      <line x1="46" y1="71" x2="72" y2="71" stroke="#fff" strokeWidth="2" opacity="0.6" />
      <line x1="78" y1="67" x2="104" y2="67" stroke="#fff" strokeWidth="2" opacity="0.6" />

      {/* cab */}
      <rect x="4" y="52" width="30" height="48" rx="6" fill="#fff" opacity="0.92" />
      <rect x="10" y="60" width="16" height="14" rx="2" fill="var(--accent)" opacity="0.7" />

      {/* wheels */}
      <circle cx="26" cy="104" r="10" fill="#fff" opacity="0.85" />
      <circle cx="26" cy="104" r="4" fill="var(--accent-dark)" opacity="0.6" />
      <circle cx="122" cy="104" r="10" fill="#fff" opacity="0.85" />
      <circle cx="122" cy="104" r="4" fill="var(--accent-dark)" opacity="0.6" />

      {/* guard beside the open door */}
      <circle cx="220" cy="46" r="11" fill="#fff" opacity="0.95" />
      <path d="M209 40 q11 -10 22 0 l-2 -3 q-9 -7 -18 0 z" fill="var(--accent-dark)" opacity="0.55" />
      <rect x="204" y="58" width="32" height="42" rx="10" fill="#fff" opacity="0.95" />
      {/* clipboard */}
      <rect x="233" y="66" width="18" height="24" rx="2" fill="#fff" opacity="0.6" />
      <line x1="236" y1="72" x2="248" y2="72" stroke="var(--accent-dark)" strokeWidth="2" opacity="0.5" />
      <line x1="236" y1="78" x2="248" y2="78" stroke="var(--accent-dark)" strokeWidth="2" opacity="0.5" />
      <line x1="236" y1="84" x2="244" y2="84" stroke="var(--accent-dark)" strokeWidth="2" opacity="0.5" />
    </svg>
  );
}
