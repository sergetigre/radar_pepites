import { query } from "@/lib/db";

export type PaysJeunes = {
  code: string;
  nom_fr: string;
  joueurs: number;
  niveau: number; // Score moyen de ses 11 meilleurs jeunes
  valeur: number | null;
  meilleur_id: number;
  meilleur: string;
  meilleur_poste: string;
  meilleur_score: number;
};

/** Pays classés sur le Score moyen de leurs 11 meilleurs jeunes. En dessous de
 *  11 joueurs notés, un pays n'est pas classé. */
export async function getPaysJeunes(saison: string): Promise<PaysJeunes[]> {
  return (await query`
    WITH jeunes AS (
      SELECT j.nationalite_principale AS code, f.joueur_id, j.nom_complet, f.poste_id,
             f.score_pepite_corrige AS score, j.valeur_marchande,
             ROW_NUMBER() OVER (PARTITION BY j.nationalite_principale
                                ORDER BY f.score_pepite_corrige DESC, f.joueur_id) AS n
      FROM public.fact_saison f
      JOIN public.dim_joueurs j ON j.joueur_id = f.joueur_id
      WHERE f.saison_id = ${saison} AND f.est_u23 AND f.score_pepite_corrige IS NOT NULL
    )
    SELECT p.code, n.nom_fr, COUNT(*)::int AS joueurs,
           (AVG(p.score) FILTER (WHERE p.n <= 11))::float8 AS niveau,
           SUM(p.valeur_marchande)::float8 AS valeur,
           MAX(p.joueur_id)  FILTER (WHERE p.n = 1) AS meilleur_id,
           MAX(p.nom_complet) FILTER (WHERE p.n = 1) AS meilleur,
           MAX(p.poste_id)   FILTER (WHERE p.n = 1) AS meilleur_poste,
           MAX(p.score)      FILTER (WHERE p.n = 1) AS meilleur_score
    FROM jeunes p
    JOIN public.dim_nationalites n ON n.nationalite_id = p.code
    GROUP BY p.code, n.nom_fr
    HAVING COUNT(*) >= 11
    ORDER BY niveau DESC, n.nom_fr
  `) as PaysJeunes[];
}
