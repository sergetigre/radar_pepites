import { GraphiqueProgression } from "@/components/charts/GraphiqueProgression";
import { Score } from "@/components/ui/Score";
import { formatNumber } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Releve, Valeur } from "@/lib/queries/historique";

const signe = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n);

// Ce que le joueur a ajouté entre deux relevés, et sa valeur au fil du temps.
// Rien ne s'affiche tant que l'historique n'a pas deux points.
export function FormeRecente({ releves, valeurs, gardien, locale, t }: { releves: Releve[]; valeurs: Valeur[]; gardien: boolean; locale: string; t: Dictionary }) {
  const tf = t.forme;
  const jour = (j: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${j}T00:00:00Z`));
  const periodes = releves.slice(1).map((r, i) => {
    const avant = releves[i];
    const ecart = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);
    return {
      jour: r.jour,
      depuis: avant.jour,
      minutes: r.minutes - avant.minutes,
      buts: ecart(r.buts, avant.buts),
      passes: ecart(r.passes_dec, avant.passes_dec),
      score: r.score,
      ecart: r.score === null || avant.score === null ? null : Math.round(r.score) - Math.round(avant.score),
    };
  }).reverse();
  const valeurChange = new Set(valeurs.map((v) => v.valeur)).size > 1;

  return (
    <>
      {periodes.length > 0 && (
        <section className="mb-9">
          <h2 className="titre mb-3">{tf.title}</h2>
          <div className="relative overflow-x-auto">
            <table className="tableau tabular-nums max-w-[860px]">
              <thead>
                <tr>
                  <th scope="col">{tf.period}</th>
                  <th scope="col">{t.progression.colMinutes}</th>
                  {!gardien && <th scope="col">{t.fiche.goals}</th>}
                  {!gardien && <th scope="col">{t.fiche.assists}</th>}
                  <th scope="col">Score</th>
                </tr>
              </thead>
              <tbody>
                {periodes.map((p) => (
                  <tr key={p.jour}>
                    <td className="whitespace-nowrap">{jour(p.depuis)} – {jour(p.jour)}</td>
                    <td>{signe(p.minutes)}</td>
                    {!gardien && <td>{p.buts === null ? "—" : signe(p.buts)}</td>}
                    {!gardien && <td>{p.passes === null ? "—" : signe(p.passes)}</td>}
                    <td className="whitespace-nowrap">
                      {p.ecart !== null && p.ecart !== 0 && (
                        <b className={`mr-2 ${p.ecart > 0 ? "text-good" : "text-versus"}`}>{signe(p.ecart)}</b>
                      )}
                      <Score valeur={p.score} locale={locale} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {valeurChange && (
        <section className="mb-9">
          <h2 className="titre">{tf.valueTitle}</h2>
          <GraphiqueProgression
            type="line"
            metrics={[{ col: "valeur", label: tf.valueLabel }]}
            data={valeurs.map((v) => ({ saison_courte: jour(v.jour), valeur: Number(formatNumber(v.valeur / 1e6)) }))}
          />
        </section>
      )}
    </>
  );
}
