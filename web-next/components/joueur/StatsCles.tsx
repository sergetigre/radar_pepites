import { Compteur } from "@/components/ui/Compteur";
import { colonneStat, estFaible, estFort } from "@/lib/rangs";
import type { Dictionary } from "@/lib/i18n/dictionaries";

// Les stats qui comptent au poste : la vraie valeur en grand, le rang dessous.
// Vert = point fort, orangé = point faible, neutre entre les deux.
export function StatsCles({ row, stats, locale, t }: { row: object; stats: string[]; locale: string; t: Dictionary }) {
  const r = row as Record<string, unknown>;
  const presentes = stats.flatMap((pct) => {
    const rang = r[pct];
    const valeur = r[colonneStat(pct) ?? ""];
    return typeof rang === "number" && typeof valeur === "number" ? [{ pct, rang, valeur }] : [];
  });
  if (presentes.length === 0) return null;

  return (
    <section className="mb-9">
      <h2 className="titre mb-4">{t.fiche.keyStats}</h2>
      <dl className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(135px,1fr))] gap-3">
        {presentes.map(({ pct, rang, valeur }) => {
          const couleur = estFort(rang) ? "var(--color-primary)" : estFaible(rang) ? "var(--color-versus)" : null;
          return (
            <div
              key={pct}
              className="rounded-lg bg-card px-4 py-3"
              style={couleur ? { background: `color-mix(in srgb, ${couleur} 24%, var(--color-card))` } : undefined}
            >
              <dt className="font-semibold leading-tight">{t.metrics[pct as keyof typeof t.metrics]}</dt>
              <dd>
                <span className="block font-display font-bold text-[2.3rem] leading-tight tabular-nums">
                  <Compteur valeur={valeur} decimales={pct.endsWith("_pct") ? 0 : 2} locale={locale} />
                  {pct.endsWith("_pct") && " %"}
                </span>
                <span aria-hidden className="block h-1.5 rounded-[3px] bg-track overflow-hidden my-1.5">
                  <span
                    className="barre block h-full rounded-[3px]"
                    style={{ width: `${rang}%`, background: couleur ?? "var(--color-text-muted)" }}
                  />
                </span>
                <span className="text-sm tabular-nums">
                  <b>{Math.round(rang)}</b> / 100
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
