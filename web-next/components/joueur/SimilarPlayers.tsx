import Link from "next/link";
import { SafeImg } from "@/components/ui/SafeImg";
import { Score } from "@/components/ui/Score";
import { lienFiche } from "@/lib/fiche";
import { formatValeur } from "@/lib/format";
import { ligueLogoInvert, ligueLogoUrl, teamLogoUrl } from "@/lib/media";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";

export type JoueurVoisin = {
  joueur_id: number;
  joueur: string;
  equipe: string;
  ligue: string;
  ligue_id: string;
  team_id_ss: number | null;
  poste_id: string;
  score: number | null;
  valeur_marchande: number | null;
  similarite?: number;
};

export function SimilarPlayers({ players, saison, locale, t }: { players: JoueurVoisin[]; saison: string; locale: string; t: Dictionary }) {
  if (players.length === 0) return <p className="text-text-muted">{t.common.insufficientData}</p>;
  return (
    <ul className="max-w-[820px]">
      {players.map((p) => (
        <li key={p.joueur_id} className="border-t border-border">
          <Link href={lienFiche(p, saison)} className="flex items-center justify-between gap-4 py-3 hover:bg-overlay">
            <span className="min-w-0">
              <b className="block text-[1.05rem]">{p.joueur}</b>
              <span className="flex flex-wrap items-center gap-x-1.5 text-text-muted">
                <SafeImg src={teamLogoUrl(p.team_id_ss)} className="club-logo" />
                <span>{p.equipe} ·</span>
                <SafeImg
                  src={ligueLogoUrl(p.ligue_id)}
                  className={`ligue-logo${ligueLogoInvert(p.ligue_id) ? " ligue-logo-invert" : ""}`}
                />
                <span>{p.ligue}</span>
              </span>
            </span>
            <span className="flex items-center gap-4 shrink-0">
              {p.similarite !== undefined && (
                <span className="hidden sm:inline text-text-muted">
                  {interpolate(t.fiche.similarity, { pct: Math.round(p.similarite * 100) })}
                </span>
              )}
              <span className="font-semibold whitespace-nowrap">{formatValeur(p.valeur_marchande, locale)}</span>
              <Score valeur={p.score} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
