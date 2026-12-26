import Link from "next/link";
import { SafeImg } from "@/components/ui/SafeImg";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { teamLogoUrl } from "@/lib/media";
import type { getMatchs, Marqueur } from "@/lib/queries/matchs";

const fois = (n: number) => (n > 1 ? ` ×${n}` : "");

/** Résultats, avec les buteurs et les passeurs de chaque équipe. */
export function ListeMatchs({ matchs, avecLigue = false, locale, t }: {
  matchs: Awaited<ReturnType<typeof getMatchs>>; avecLigue?: boolean; locale: string; t: Dictionary;
}) {
  const jour = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Paris" });
  const ligne = (tous: Marqueur[], a_domicile: boolean, cle: "buts" | "passes") =>
    tous.filter((x) => x.a_domicile === a_domicile && x[cle] > 0).map((x) => x.nom + fois(x[cle])).join(", ");

  return (
    <ul className="grid lg:grid-cols-2 gap-3">
      {matchs.map((m) => {
        const equipe = (domicile: boolean) => {
          const buts = ligne(m.marqueurs ?? [], domicile, "buts");
          const passes = ligne(m.marqueurs ?? [], domicile, "passes");
          const [pour, contre] = domicile ? [m.buts_domicile, m.buts_exterieur] : [m.buts_exterieur, m.buts_domicile];
          return (
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4">
              <span className={pour > contre ? "font-bold" : ""}>
                <SafeImg src={teamLogoUrl(domicile ? m.domicile_id : m.exterieur_id)} className="club-logo" />
                {domicile ? m.domicile : m.exterieur}
              </span>
              <b className="font-display text-[1.5rem] leading-none tabular-nums">{pour}</b>
              {(buts || passes) && (
                <p className="col-span-2 text-[0.93rem] text-text-muted">
                  {buts && <>{t.fiche.goals} : {buts}</>}
                  {buts && passes && <br />}
                  {passes && <>{t.fiche.assists} : {passes}</>}
                </p>
              )}
            </div>
          );
        };
        return (
          <li key={m.match_id}>
            <Link href={`/match?id=${m.match_id}`} className="h-full flex flex-col gap-2.5 bg-card border border-border rounded-lg p-4 hover:border-primary">
              <span className="text-[0.93rem] text-text-muted">
                {jour.format(m.debut)}
                {m.journee !== null && `, ${t.matchs.round} ${m.journee}`}
                {avecLigue && `, ${m.ligue}`}
              </span>
              {equipe(true)}
              {equipe(false)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
