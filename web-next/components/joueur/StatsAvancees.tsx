import { formatNumber } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { estFaible, estFort } from "@/lib/rangs";
import { estPourcentage, type LigneAvancee } from "@/lib/stats-avancees";

// Duels, centres, erreurs... : la valeur et le rang au poste, hors Score Pépite.
export function StatsAvancees({ lignes, locale, t }: { lignes: LigneAvancee[]; locale: string; t: Dictionary }) {
  if (lignes.length === 0) return null;
  const A = t.avancees;

  return (
    <section className="border-t border-border mt-8 pt-7">
      <h2 className="titre">{A.title}</h2>
      <p className="text-text-muted mt-1 mb-5">{A.hint}</p>
      <dl className="grid md:grid-cols-2 gap-x-14 gap-y-4">
        {lignes.map(({ stat, valeur, rang }) => {
          const couleur = estFort(rang) ? "var(--color-good)" : estFaible(rang) ? "var(--color-versus)" : "var(--color-text-muted)";
          return (
            <div key={stat} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 items-baseline">
              <dt className="font-semibold leading-tight">{A.stats[stat]}</dt>
              <dd className="tabular-nums text-right">
                <b className="font-display text-xl">
                  {formatNumber(valeur, estPourcentage(stat) ? 0 : 2, locale)}
                  {estPourcentage(stat) && " %"}
                </b>
                <span className="text-sm text-text-muted inline-block w-[66px]">{Math.round(rang)} / 100</span>
              </dd>
              <dd aria-hidden className="col-span-2 h-2 rounded-[3px] bg-track overflow-hidden mt-1.5">
                <span className="barre block h-full rounded-[3px]" style={{ width: `${rang}%`, background: couleur }} />
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
