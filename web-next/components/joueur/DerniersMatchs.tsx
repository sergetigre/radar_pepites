import Link from "next/link";
import { CourbeForme } from "@/components/charts/CourbeForme";
import { Note } from "@/components/matchs/Note";
import { SafeImg } from "@/components/ui/SafeImg";
import { formatNumber } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { teamLogoUrl } from "@/lib/media";
import type { getMatchsJoueur } from "@/lib/queries/matchs";

const AFFICHES = 5;
const POINTS_MINIMUM = 3; // en dessous, ce n'est pas une courbe

/** La note match par match, puis les 5 derniers matchs en détail. `matchs` :
 *  toute la saison, du plus récent au plus ancien. */
export function DerniersMatchs({ matchs, gardien, locale, t }: {
  matchs: Awaited<ReturnType<typeof getMatchsJoueur>>; gardien: boolean; locale: string; t: Dictionary;
}) {
  if (matchs.length === 0) return null;
  const tm = t.matchs;
  const jour = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "Europe/Paris" });
  const colonnes: [string, (m: (typeof matchs)[number]) => string | number][] = gardien
    ? [
        [tm.saves, (m) => m.arrets],
        [tm.conceded, (m) => (m.a_domicile ? m.buts_exterieur : m.buts_domicile)],
        [t.metricsShort.goals_prevented, (m) => formatNumber(m.buts_evites, 2, locale)],
      ]
    : [
        [t.fiche.goals, (m) => m.buts],
        [t.fiche.assists, (m) => m.passes_dec],
        ["xG", (m) => formatNumber(m.xg, 2, locale)],
        [tm.shots, (m) => m.tirs],
        ["Key Passes", (m) => m.passes_cles],
        ["Dribbles", (m) => m.dribbles],
        [tm.tackles, (m) => m.tacles],
        ["Interceptions", (m) => m.interceptions],
      ];

  const points = matchs.flatMap((m) =>
    m.note === null ? [] : [{
      jour: jour.format(m.debut),
      match: `${m.domicile} ${m.buts_domicile}-${m.buts_exterieur} ${m.exterieur}`,
      note: m.note,
      detail: [`${m.minutes} min`, ...colonnes.slice(0, gardien ? 1 : 2).map(([nom, lire]) => `${nom} ${lire(m)}`)].join(", "),
    }]
  ).reverse();

  return (
    <section className="border-t border-border mt-8 pt-7">
      {points.length >= POINTS_MINIMUM && (
        <div className="mb-8">
          <h2 className="titre">{tm.curve}</h2>
          <CourbeForme points={points} />
        </div>
      )}
      <h2 className="titre mb-3">{tm.last5}</h2>
      <div className="relative overflow-x-auto">
        <table className="tableau tabular-nums">
          <thead>
            <tr>
              <th scope="col">{tm.match}</th>
              <th scope="col">{t.progression.colMinutes}</th>
              {colonnes.map(([nom]) => <th key={nom} scope="col">{nom}</th>)}
              <th scope="col">{tm.rating}</th>
            </tr>
          </thead>
          <tbody>
            {matchs.slice(0, AFFICHES).map((m) => {
              const ecart = (m.buts_domicile - m.buts_exterieur) * (m.a_domicile ? 1 : -1);
              return (
                <tr key={m.match_id}>
                  <td className="min-w-[165px]">
                    <Link href={`/match?id=${m.match_id}`} className="font-semibold hover:underline">
                      <SafeImg src={teamLogoUrl(m.a_domicile ? m.exterieur_id : m.domicile_id)} className="club-logo" />
                      {m.a_domicile ? m.exterieur : m.domicile}
                    </Link>
                    <span className="block text-[0.93rem] text-text-muted">
                      {jour.format(m.debut)}, {m.a_domicile ? tm.home : tm.away},{" "}
                      <b className={ecart > 0 ? "text-good" : ecart < 0 ? "text-versus" : ""}>
                        {ecart > 0 ? tm.won : ecart < 0 ? tm.lost : tm.drawn} {m.buts_domicile}-{m.buts_exterieur}
                      </b>
                    </span>
                  </td>
                  <td>{m.minutes}</td>
                  {colonnes.map(([nom, lire]) => {
                    const v = lire(m);
                    return <td key={nom} className={v === 0 ? "text-text-muted" : "font-semibold"}>{v}</td>;
                  })}
                  <td><Note valeur={m.note} locale={locale} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
