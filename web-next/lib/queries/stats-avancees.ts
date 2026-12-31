import { query } from "@/lib/db";
import { A_EVITER, STATS_GARDIEN, STATS_JOUEUR, type LigneAvancee } from "@/lib/stats-avancees";

// Mêmes seuils que etl/load/gold_builder.py.
const MINUTES_MIN = { joueur: 450, gardien: 270 };

/** Les statistiques avancées d'un joueur et son rang au poste. Vide sous le
 *  seuil de temps de jeu, et tant que le PC n'a pas créé la table. */
export async function getStatsAvancees(joueur: number, saison: string, poste: string): Promise<LigneAvancee[]> {
  const [{ pret }] = await query<{ pret: boolean }>`SELECT to_regclass('public.stats_avancees') IS NOT NULL AS pret`;
  if (!pret) return [];
  const gardien = poste === "GK";
  const voulues = gardien ? STATS_GARDIEN : STATS_JOUEUR;
  // Un joueur passé d'un championnat à l'autre a deux lignes : totaux ajoutés,
  // pourcentages pondérés par le temps de jeu.
  const lignes = await query<LigneAvancee>`
    WITH v AS (
      SELECT s.joueur_id, e.key AS stat,
             CASE WHEN e.key LIKE '%Percentage' THEN SUM(e.value::float8 * s.minutes) / SUM(s.minutes)
                  ELSE SUM(e.value::float8) / SUM(s.minutes) * 90 END AS valeur
      FROM public.fact_saison f
      JOIN public.stats_avancees s ON s.joueur_id = f.joueur_id AND s.saison_id = f.saison_id
      CROSS JOIN LATERAL jsonb_each(s.stats || CASE WHEN s.stats->'penaltyGoals' IS NULL THEN '{}'::jsonb
        ELSE jsonb_build_object('npGoals', (s.stats->'goals')::float8 - (s.stats->'penaltyGoals')::float8) END) e
      WHERE f.saison_id = ${saison} AND f.poste_id = ${poste}
        AND f.minutes >= ${gardien ? MINUTES_MIN.gardien : MINUTES_MIN.joueur}::int
        AND e.key = ANY(${[...voulues]}::text[])
      GROUP BY 1, 2
    ), r AS (
      SELECT joueur_id, stat, valeur,
             -- À éviter : part des joueurs qui font pareil ou pire. Aucune erreur vaut donc 100.
             (CASE WHEN stat = ANY(${[...A_EVITER]}::text[])
                   THEN COUNT(*) OVER (PARTITION BY stat) - RANK() OVER (PARTITION BY stat ORDER BY valeur) + 1
                   ELSE RANK() OVER (PARTITION BY stat ORDER BY valeur) + (COUNT(*) OVER (PARTITION BY stat, valeur) - 1) / 2.0
              END / COUNT(*) OVER (PARTITION BY stat)::numeric * 100)::float8 AS rang
      FROM v
    )
    SELECT stat, valeur, rang FROM r WHERE joueur_id = ${joueur}::text
  `;
  return voulues.flatMap((stat) => {
    const l = lignes.find((x) => x.stat === stat);
    return l ? [l] : [];
  });
}
