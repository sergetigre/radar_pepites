import { query } from "@/lib/db";
import { completer } from "@/lib/queries/stats-avancees";
import { MINUTES_FIABLES, MINUTES_FIABLES_GARDIEN } from "@/lib/recherche";
import type { StatPerso } from "@/lib/score-perso";

export type JoueurRangs = {
  joueur_id: number;
  joueur: string;
  poste_id: string;
  age: number;
  equipe: string;
  ligue: string;
  team_id_ss: number | null;
  valeur_marchande: number | null;
  score: number | null;
  coefficient: number | null; // niveau du championnat, tel qu'appliqué au Score Pépite
} & Partial<Record<StatPerso, number | null>>;

/** Les jeunes d'une saison et leurs rangs à leur poste. */
export async function getRangsJeunes(saison: string, ligue: string, postes: string[], ageMax: number): Promise<JoueurRangs[]> {
  const lus = await query<JoueurRangs>`
    SELECT f.joueur_id, j.nom_complet AS joueur, f.poste_id, f.age, f.equipes AS equipe, l.nom_complet AS ligue,
           e.team_id_ss, j.valeur_marchande, f.score_pepite_corrige AS score,
           f.score_pepite_corrige / NULLIF(f.score_pepite, 0) AS coefficient,
           f.pct_goals_p90, f.pct_xg_p90, f.pct_shots_p90, f.pct_assists_p90, f.pct_xag_p90, f.pct_key_passes_p90,
           f.pct_dribbles_p90, f.pct_passes_pct, f.pct_tackles_p90, f.pct_interceptions_p90, f.pct_degagements_p90,
           f.pct_goals_prevented, f.pct_save_pct, f.pct_saves_p90, f.pct_clean_sheets_pct, f.pct_long_balls_pct
    FROM public.fact_saison f
    JOIN public.dim_joueurs j ON j.joueur_id = f.joueur_id
    JOIN public.dim_equipes e ON e.equipe_id = f.equipe_id
    JOIN public.dim_ligues  l ON l.ligue_id  = f.ligue_id
    WHERE f.saison_id = ${saison} AND f.est_u23 AND f.age <= ${ageMax}::int
      AND f.minutes >= CASE WHEN f.poste_id = 'GK' THEN ${MINUTES_FIABLES_GARDIEN}::int ELSE ${MINUTES_FIABLES}::int END
      AND f.poste_id = ANY(${postes}::text[])
      AND (${ligue}::text = '' OR f.ligue_id = ${ligue}::text)
  `;
  return completer(lus, saison, postes);
}
