// Companion illustration for the Dashboard band: the boom barrier lifted,
// a truck rolling through, and the guard waving it in past the factory
// building — the moment right after the check in TruckCheck.jsx clears.
export default function GateEntry() {
  return (
    <svg viewBox="0 0 300 120" width="220" height="88" role="img" aria-label="A guard waves a truck through the raised gate barrier into the factory">
      {/* factory silhouette, background layer */}
      <rect x="180" y="24" width="100" height="70" fill="#fff" opacity="0.18" />
      <polygon points="180,24 230,4 280,24" fill="#fff" opacity="0.18" />
      <rect x="196" y="40" width="14" height="14" fill="#fff" opacity="0.28" />
      <rect x="222" y="40" width="14" height="14" fill="#fff" opacity="0.28" />
      <rect x="248" y="40" width="14" height="14" fill="#fff" opacity="0.28" />

      {/* ground */}
      <line x1="10" y1="100" x2="290" y2="100" stroke="#fff" strokeWidth="2" opacity="0.2" />

      {/* gate post + raised barrier */}
      <rect x="96" y="30" width="8" height="70" rx="2" fill="#fff" opacity="0.55" />
      <g transform="rotate(-58 100 34)">
        <rect x="100" y="30" width="86" height="9" rx="4" fill="#fff" opacity="0.85" />
        <rect x="100" y="30" width="14" height="9" fill="var(--accent-dark)" opacity="0.6" />
        <rect x="128" y="30" width="14" height="9" fill="var(--accent-dark)" opacity="0.6" />
        <rect x="156" y="30" width="14" height="9" fill="var(--accent-dark)" opacity="0.6" />
      </g>

      {/* truck rolling through */}
      <rect x="14" y="56" width="66" height="34" rx="6" fill="#fff" opacity="0.92" />
      <rect x="80" y="64" width="24" height="26" rx="5" fill="#fff" opacity="0.92" />
      <rect x="86" y="70" width="12" height="10" rx="2" fill="var(--accent)" opacity="0.6" />
      <circle cx="34" cy="94" r="8" fill="#fff" opacity="0.85" />
      <circle cx="88" cy="94" r="8" fill="#fff" opacity="0.85" />

      {/* guard waving it through */}
      <circle cx="140" cy="66" r="10" fill="#fff" opacity="0.95" />
      <rect x="130" y="76" width="20" height="24" rx="8" fill="#fff" opacity="0.95" />
      <rect x="146" y="64" width="16" height="6" rx="3" fill="#fff" opacity="0.9" transform="rotate(-25 146 64)" />
    </svg>
  );
}
