import { morceau, query } from "@/lib/db";
import { MINUTES_FIABLES, MINUTES_FIABLES_GARDIEN } from "@/lib/recherche";
import { A_EVITER, STATS_GARDIEN, STATS_JOUEUR, type LigneAvancee } from "@/lib/stats-avancees";

/** Sous-requête (joueur_id, a) : les statistiques avancées des joueurs d'une
 *  saison à ces postes, et leurs rangs sous `pct_…`. Mêmes calculs que
 *  etl/load/avancees_score.py et gold_builder.py, lus en direct. `stats` : sans
 *  liste, toutes. */
export const avancees = (saison: string, postes: string[], stats: string[] | null = null) => morceau`(
  WITH t AS (
    -- Un joueur passé d'un championnat à l'autre a deux lignes : totaux
    -- ajoutés, pourcentages pondérés par le temps de jeu.
    SELECT f.joueur_id, f.poste_id, f.buts_p90, f.xg_p90,
      f.minutes >= CASE WHEN f.poste_id = 'GK' THEN ${MINUTES_FIABLES_GARDIEN}::int ELSE ${MINUTES_FIABLES}::int END AS classe,
      90.0 / SUM(s.minutes) AS par90,
      SUM((s.stats->>'goals')::float8 - (s.stats->>'penaltyGoals')::float8) AS buts,
      SUM((s.stats->>'penaltiesTaken')::float8) AS penaltys,
      SUM((s.stats->>'accurateFinalThirdPasses')::float8) AS passes_tiers,
      SUM((s.stats->>'accurateCrosses')::float8) AS centres,
      SUM((s.stats->>'ballRecovery')::float8) AS recuperations,
      SUM((s.stats->>'possessionWonAttThird')::float8) AS gagnes_haut,
      SUM((s.stats->>'dribbledPast')::float8) AS dribbles_subis,
      SUM((s.stats->>'highClaims')::float8) AS ballons_captes,
      SUM((s.stats->>'successfulRunsOut')::float8) AS sorties,
      SUM((s.stats->>'aerialDuelsWonPercentage')::float8 * s.minutes) / SUM(s.minutes) AS duels_aeriens,
      SUM((s.stats->>'groundDuelsWonPercentage')::float8 * s.minutes) / SUM(s.minutes) AS duels_sol
    FROM public.fact_saison f
    LEFT JOIN public.stats_avancees s ON s.joueur_id = f.joueur_id AND s.saison_id = f.saison_id AND s.minutes > 0
    WHERE f.saison_id = ${saison} AND f.poste_id = ANY(${postes}::text[])
    GROUP BY f.joueur_id, f.poste_id, f.buts_p90, f.xg_p90, f.minutes
  ), v AS (
    SELECT t.joueur_id, t.poste_id, t.classe, x.stat, x.valeur
    FROM t CROSS JOIN LATERAL (VALUES
      ('npgoals_p90', COALESCE(buts * par90, buts_p90)),
      ('npxg_p90', CASE WHEN xg_p90 IS NOT NULL THEN GREATEST(0, xg_p90 - 0.79 * COALESCE(penaltys * par90, 0)) END),
      ('passes_tiers_p90', passes_tiers * par90),
      ('centres_p90', centres * par90),
      ('recuperations_p90', recuperations * par90),
      ('gagnes_haut_p90', gagnes_haut * par90),
      ('dribbles_subis_p90', dribbles_subis * par90),
      ('ballons_captes_p90', ballons_captes * par90),
      ('sorties_p90', sorties * par90),
      ('duels_aeriens_pct', duels_aeriens),
      ('duels_sol_pct', duels_sol)
    ) x(stat, valeur)
    WHERE x.valeur IS NOT NULL AND (${stats}::text[] IS NULL OR x.stat = ANY(${stats}::text[]))
  ), r AS (
    SELECT joueur_id, poste_id, stat, valeur, CASE WHEN classe THEN
      (RANK() OVER (PARTITION BY poste_id, classe, stat ORDER BY CASE WHEN stat = 'dribbles_subis_p90' THEN -valeur ELSE valeur END)
       + (COUNT(*) OVER (PARTITION BY poste_id, classe, stat, valeur) - 1) / 2.0)::float8
      / COUNT(*) OVER (PARTITION BY poste_id, classe, stat) * 100 END AS rang
    FROM v
  )
  SELECT joueur_id, jsonb_object_agg(stat, valeur) || jsonb_object_agg('pct_' || stat, rang) AS a
  FROM r GROUP BY joueur_id, poste_id -- un seul poste par joueur ; sans lui, Postgres prévoit 200 joueurs et joint lentement
)`;

/** Les mêmes, à ajouter à des lignes déjà lues. */
export async function completer<T extends { joueur_id: number }>(lignes: T[], saison: string, postes: string[], stats: string[] | null = null): Promise<T[]> {
  if (lignes.length === 0) return lignes;
  const lues = await query<{ joueur_id: number; a: Record<string, number | null> }>`
    SELECT x.joueur_id, x.a FROM ${avancees(saison, postes, stats)} x
    WHERE x.joueur_id = ANY(${lignes.map((l) => String(l.joueur_id))}::text[])
  `;
  const parJoueur = new Map(lues.map((l) => [l.joueur_id, l.a]));
  return lignes.map((l) => ({ ...l, ...parJoueur.get(l.joueur_id) }));
}

/** Les autres statistiques avancées d'un joueur et son rang au poste. Vide
 *  sous le seuil de temps de jeu. */
export async function getStatsAvancees(joueur: number, saison: string, poste: string): Promise<LigneAvancee[]> {
  const gardien = poste === "GK";
  const voulues = gardien ? STATS_GARDIEN : STATS_JOUEUR;
  const lignes = await query<LigneAvancee>`
    WITH v AS (
      SELECT s.joueur_id, e.key AS stat,
             SUM(e.value::float8) / SUM(s.minutes) * 90 AS valeur
      FROM public.fact_saison f
      JOIN public.stats_avancees s ON s.joueur_id = f.joueur_id AND s.saison_id = f.saison_id
      CROSS JOIN LATERAL jsonb_each(s.stats) e
      WHERE f.saison_id = ${saison} AND f.poste_id = ${poste}
        AND f.minutes >= ${gardien ? MINUTES_FIABLES_GARDIEN : MINUTES_FIABLES}::int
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
