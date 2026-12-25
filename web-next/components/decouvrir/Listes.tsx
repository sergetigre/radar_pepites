import Link from "next/link";
import { SafeImg } from "@/components/ui/SafeImg";
import { Score } from "@/components/ui/Score";
import { lienFiche } from "@/lib/fiche";
import { teamLogoUrl } from "@/lib/media";
import type { ProgresRow } from "@/lib/queries/joueurs";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";

export type LigneJoueur = {
  joueur_id: number;
  joueur: string;
  poste_id: string;
  sousTitre: string;
  team_id_ss?: number | null;
  detail?: string;
  score: number | null;
};

export function ListeJoueurs({ lignes, saison, grille = false }: { lignes: LigneJoueur[]; saison: string; grille?: boolean }) {
  return (
    <ul className={grille ? "grid sm:grid-cols-2 lg:grid-cols-5 gap-x-7" : undefined}>
      {lignes.map((l) => (
        <li key={l.joueur_id} className="border-t border-border">
          <Link href={lienFiche(l, saison)} className="flex items-center justify-between gap-3 py-2.5 hover:bg-overlay">
            <span className="min-w-0">
              <b className="block text-[1.05rem]">{l.joueur}</b>
              <span className="flex items-center gap-1.5 text-[0.95rem] text-text-muted">
                <SafeImg src={teamLogoUrl(l.team_id_ss)} className="club-logo" />
                <span className="truncate">{l.sousTitre}</span>
              </span>
            </span>
            <span className="flex items-center gap-3 shrink-0">
              {l.detail && <span className="font-semibold whitespace-nowrap">{l.detail}</span>}
              <Score valeur={l.score} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Courbe({ saisons, scores }: { saisons: string[]; scores: number[] }) {
  const [L, H] = [300, 104];
  const x = (i: number) => 26 + (i * (L - 56)) / (scores.length - 1);
  const y = (v: number) => H - 26 - (v / 100) * (H - 50);
  return (
    <svg
      role="img"
      aria-label={saisons.map((s, i) => `${s} : ${Math.round(scores[i])}`).join(", ")}
      viewBox={`0 0 ${L} ${H}`}
      className="w-full h-auto text-primary"
    >
      <polyline points={scores.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="3" />
      {scores.map((v, i) => (
        <g key={saisons[i]} textAnchor="middle">
          <circle cx={x(i)} cy={y(v)} r={i === scores.length - 1 ? 6 : 4} fill="currentColor" />
          <text x={x(i)} y={y(v) - 11} fontSize="16" fontWeight="700" className="fill-text">{Math.round(v)}</text>
          <text x={x(i)} y={H - 4} fontSize="13" className="fill-text-muted">{saisons[i]}</text>
        </g>
      ))}
    </svg>
  );
}

export function EnProgression({ joueurs, saison, t }: { joueurs: ProgresRow[]; saison: string; t: Dictionary }) {
  if (joueurs.length === 0) return <p className="text-text-muted">{t.common.noData}</p>;
  return (
    <ul>
      {joueurs.map((j) => {
        const gain = Math.round(j.scores[j.scores.length - 1]) - Math.round(j.scores[0]);
        return (
          <li key={j.joueur_id} className="border-t border-border">
            <Link href={`${lienFiche(j, saison)}&vue=progression`} className="grid grid-cols-2 gap-5 items-center py-3 hover:bg-overlay">
              <span>
                <b className="block text-[1.05rem]">{j.joueur}</b>
                <span className="block text-[0.95rem] text-text-muted">{j.equipe}, {j.age} {t.common.years}</span>
                <span className="block font-bold text-primary">{interpolate(t.decouvrir.gain, { n: gain })}</span>
              </span>
              <Courbe saisons={j.saisons} scores={j.scores} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
