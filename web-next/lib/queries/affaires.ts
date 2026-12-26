import { query } from "@/lib/db";

export type JeuneEvalue = {
  joueur_id: number;
  joueur: string;
  poste_id: string;
  age: number;
  ligue_id: string;
  ligue: string;
  equipe: string;
  team_id_ss: number | null;
  score: number;
  valeur_marchande: number;
};

/** Les 23 ans et moins qui ont un Score et une valeur cette saison-là. */
export async function getJeunesEvalues(saison: string): Promise<JeuneEvalue[]> {
  return (await query`
    SELECT f.joueur_id, j.nom_complet AS joueur, f.poste_id, f.age, f.ligue_id, l.nom_complet AS ligue,
           e.nom_complet AS equipe, e.team_id_ss, f.score_pepite_corrige AS score,
           j.valeur_marchande::float8 AS valeur_marchande
    FROM public.fact_saison f
    JOIN public.dim_joueurs j ON j.joueur_id = f.joueur_id
    JOIN public.dim_equipes e ON e.equipe_id = f.equipe_id
    JOIN public.dim_ligues  l ON l.ligue_id = f.ligue_id
    WHERE f.saison_id = ${saison} AND f.est_u23
      AND f.score_pepite_corrige IS NOT NULL AND j.valeur_marchande > 0
    ORDER BY f.score_pepite_corrige DESC, f.joueur_id
  `) as JeuneEvalue[];
}
