import { query } from "@/lib/db";
import type { Candidat } from "@/lib/equipe";
import { MINUTES_FIABLES, MINUTES_FIABLES_GARDIEN } from "@/lib/recherche";

export type JoueurEquipe = Candidat & { joueur: string; age: number; equipe: string; ligue: string };

export async function getCandidats(saison: string, ageMax: number, ligue: string, sans: number[]): Promise<JoueurEquipe[]> {
  return (await query`
    SELECT f.joueur_id, j.nom_complet AS joueur, f.poste_id, f.age, e.nom_complet AS equipe,
           l.nom_complet AS ligue, f.score_pepite_corrige AS score, j.valeur_marchande
    FROM public.fact_saison f
    JOIN public.dim_joueurs j ON f.joueur_id = j.joueur_id
    JOIN public.dim_equipes e ON f.equipe_id = e.equipe_id
    JOIN public.dim_ligues  l ON f.ligue_id  = l.ligue_id
    WHERE f.saison_id = ${saison} AND f.est_u23 AND f.age <= ${ageMax}::int
      AND f.minutes >= CASE WHEN f.poste_id = 'GK' THEN ${MINUTES_FIABLES_GARDIEN}::int ELSE ${MINUTES_FIABLES}::int END
      AND f.score_pepite_corrige IS NOT NULL AND j.valeur_marchande > 0
      AND (${ligue}::text = '' OR f.ligue_id = ${ligue}::text)
      AND NOT (f.joueur_id = ANY(${sans.map(String)}::text[]))
  `) as JoueurEquipe[];
}
