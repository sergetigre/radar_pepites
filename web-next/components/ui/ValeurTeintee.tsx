import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";

const teinte = (rang: number) => ({
  background: `color-mix(in srgb, var(--color-primary) ${Math.round(Math.min(rang, 100) - 50)}%, transparent)`,
});

// Plus le joueur est proche du sommet à son poste, plus le vert est soutenu.
// Aucune teinte dans la moitié basse : on souligne les points forts.
export function ValeurTeintee({ rang, t, children }: { rang: number | null; t: Dictionary; children: React.ReactNode }) {
  if (rang === null) return <>{children}</>;
  return (
    <span
      className="valeur-teintee"
      style={rang > 50 ? teinte(rang) : undefined}
      title={interpolate(t.common.rankTitle, { n: Math.round(rang) })}
    >
      {children}
    </span>
  );
}

export function LegendeTeinte({ t }: { t: Dictionary }) {
  return (
    <p className="flex items-center gap-x-2 text-sm text-text-muted mb-3">
      <span
        aria-hidden
        className="shrink-0 w-14 h-3 rounded-[3px]"
        style={{ background: "linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-primary) 50%, transparent))" }}
      />
      {t.common.rankLegend}
    </p>
  );
}
