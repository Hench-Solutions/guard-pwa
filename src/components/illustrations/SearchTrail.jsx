// Companion mark for the View Gate Pass band: past entries as a small
// stack of cards, found again through a magnifying glass — same light,
// white-on-color treatment as TruckCheck and GateEntry.
export default function SearchTrail() {
  return (
    <svg viewBox="0 0 300 110" width="200" height="74" role="img" aria-label="A magnifying glass finding a gate pass among a stack of past records">
      <ellipse cx="150" cy="98" rx="90" ry="6" fill="#fff" opacity="0.15" />

      {/* stack of past record cards */}
      <rect x="86" y="30" width="90" height="56" rx="8" fill="#fff" opacity="0.35" transform="rotate(-6 131 58)" />
      <rect x="96" y="26" width="90" height="56" rx="8" fill="#fff" opacity="0.55" transform="rotate(4 141 54)" />
      <rect x="92" y="22" width="90" height="56" rx="8" fill="#fff" opacity="0.92" />
      <line x1="104" y1="38" x2="150" y2="38" stroke="var(--accent-dark)" strokeWidth="3" opacity="0.5" />
      <line x1="104" y1="48" x2="164" y2="48" stroke="var(--accent-dark)" strokeWidth="3" opacity="0.35" />
      <line x1="104" y1="58" x2="140" y2="58" stroke="var(--accent-dark)" strokeWidth="3" opacity="0.35" />

      {/* magnifying glass */}
      <circle cx="210" cy="60" r="26" fill="none" stroke="#fff" strokeWidth="7" opacity="0.95" />
      <line x1="229" y1="79" x2="248" y2="98" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity="0.95" />
    </svg>
  );
}
