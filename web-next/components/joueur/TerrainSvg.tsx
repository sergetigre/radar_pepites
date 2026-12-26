// Position du poste sur un terrain vu de dessus, attaque vers le haut.
const POSITIONS: Record<string, [number, number]> = {
  CB: [50, 108], LB: [18, 100], RB: [82, 100], DF: [50, 100],
  CM: [50, 74], MF: [50, 74],
  AM: [50, 48],
  LW: [18, 32], RW: [82, 32],
  FW: [50, 20],
};

export function TerrainSvg({ poste, label }: { poste: string; label: string }) {
  const [x, y] = POSITIONS[poste] ?? [50, 70];
  return (
    <svg role="img" aria-label={label} viewBox="0 0 100 140" className="w-[150px] h-auto rounded-md">
      <rect width="100" height="140" fill="var(--color-pitch)" />
      <g fill="none" stroke="var(--color-pitch-line)">
        <rect x="4" y="4" width="92" height="132" />
        <path d="M4 70 H96 M28 4 V24 H72 V4 M28 136 V116 H72 V136" />
        <circle cx="50" cy="70" r="13" />
      </g>
      <circle cx={x} cy={y} r="7" fill="var(--color-accent)" />
    </svg>
  );
}
