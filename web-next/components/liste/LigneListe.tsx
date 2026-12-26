import Link from "next/link";
import { dateMatch } from "@/components/matchs/ProchainsMatchs";
import { SafeImg } from "@/components/ui/SafeImg";
import { Score } from "@/components/ui/Score";
import { lienFiche } from "@/lib/fiche";
import { formatValeur } from "@/lib/format";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";
import { ligueLogoInvert, ligueLogoUrl, teamLogoUrl } from "@/lib/media";
import type { JoueurListe } from "@/lib/queries/liste";

/** Une ligne de liste : le joueur à gauche, sa valeur et son score à droite. */
export function LigneListe({
  joueur: j,
  locale,
  t,
  sousValeur,
  sousScore,
}: {
  joueur: JoueurListe;
  locale: string;
  t: Dictionary;
  sousValeur?: React.ReactNode;
  sousScore?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 flex-1 min-w-0">
      <div className="min-w-0 basis-[230px] flex-1">
        <Link href={lienFiche(j, j.saison_id)} className="font-bold text-[1.1rem] hover:underline">{j.joueur}</Link>
        <p className="text-text-muted">
          {t.postes.labels[j.poste_id as keyof typeof t.postes.labels] ?? j.poste_id}, {j.age} {t.common.years}
        </p>
        <p className="flex flex-wrap items-center gap-x-1.5 text-text-muted">
          <SafeImg src={teamLogoUrl(j.team_id_ss)} className="club-logo" />
          <span>{j.equipe},</span>
          <SafeImg src={ligueLogoUrl(j.ligue_id)} className={`ligue-logo${ligueLogoInvert(j.ligue_id) ? " ligue-logo-invert" : ""}`} />
          <span>{j.ligue}</span>
        </p>
        {j.prochain && (
          <p>
            {interpolate(t.calendrier.next, {
              date: dateMatch(j.prochain.debut, locale),
              team: j.prochain.adversaire,
              place: j.prochain.a_domicile ? t.matchs.home : t.matchs.away,
            })}
          </p>
        )}
      </div>
      <div className="flex items-start gap-5 text-right">
        <span className="whitespace-nowrap">
          <b className="block leading-[32px]">{formatValeur(j.valeur_marchande, locale)}</b>
          {sousValeur}
        </span>
        <span className="min-w-[64px]">
          <Score valeur={j.score} locale={locale} />
          {sousScore}
        </span>
      </div>
    </div>
  );
}
