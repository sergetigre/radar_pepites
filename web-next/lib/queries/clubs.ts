import { query } from "@/lib/db";
import type { LigneEffectif } from "@/lib/club";

export type Club = { equipe_id: number; nom: string; ligue_id: string; ligue: string; team_id_ss: number | null };
export type JoueurEffectif = LigneEffectif & { joueur_id: number; joueur: string; valeur_marchande: number | null };

export async function getClub(id: number): Promise<{ club: Club; saisons: string[] } | null> {
  const [clubs, saisons] = await Promise.all([
    query`
      SELECT e.equipe_id, e.nom_complet AS nom, e.ligue_id, l.nom_complet AS ligue, e.team_id_ss
      FROM public.dim_equipes e
      JOIN public.dim_ligues l ON l.ligue_id = e.ligue_id
      WHERE e.equipe_id = ${id}::text
    `,
    query`
      SELECT DISTINCT saison_id FROM public.fact_saison
      WHERE equipe_id = ${id}::text ORDER BY saison_id DESC
    `,
  ]);
  if (clubs.length === 0 || saisons.length === 0) return null;
  return { club: clubs[0] as Club, saisons: saisons.map((s) => s.saison_id as string) };
}

/** Tous les joueurs du championnat du club cette saison-là : le club se juge
 *  par rapport aux autres. */
export async function getEffectifs(club: number, saison: string): Promise<JoueurEffectif[]> {
  return (await query`
    SELECT f.equipe_id, f.joueur_id, j.nom_complet AS joueur, f.poste_id, f.age, f.minutes,
           f.score_pepite_corrige AS score, j.valeur_marchande
    FROM public.fact_saison f
    JOIN public.dim_joueurs j ON j.joueur_id = f.joueur_id
    WHERE f.saison_id = ${saison}
      AND f.ligue_id = (
        SELECT ligue_id FROM public.fact_saison
        WHERE equipe_id = ${club}::text AND saison_id = ${saison} LIMIT 1
      )
  `) as JoueurEffectif[];
}

export type ClubJeunes = {
  equipe_id: number;
  club: string;
  ligue: string;
  team_id_ss: number | null;
  part: number; // % du temps de jeu donné aux 23 ans et moins
  valeur: number | null;
  meilleur_id: number | null;
  meilleur: string | null;
  meilleur_poste: string | null;
  meilleur_score: number | null;
};

/** Clubs classés par temps de jeu donné aux jeunes. Les clubs aux données
 *  partielles (barrages) sont écartés : moins de la moitié du temps de jeu
 *  médian de leur championnat, comme dans `clubsComplets`. */
export async function getClubsJeunes(saison: string, ligue: string): Promise<ClubJeunes[]> {
  return (await query`
    WITH clubs AS (
      SELECT f.ligue_id, f.equipe_id, SUM(f.minutes) AS minutes,
             SUM(f.minutes) FILTER (WHERE f.est_u23) AS minutes_jeunes,
             SUM(j.valeur_marchande) FILTER (WHERE f.est_u23) AS valeur
      FROM public.fact_saison f
      JOIN public.dim_joueurs j ON j.joueur_id = f.joueur_id
      WHERE f.saison_id = ${saison} AND (${ligue}::text = '' OR f.ligue_id = ${ligue}::text)
      GROUP BY f.ligue_id, f.equipe_id
    ), medianes AS (
      SELECT ligue_id, PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY minutes) AS mediane FROM clubs GROUP BY ligue_id
    ), meilleurs AS (
      SELECT DISTINCT ON (f.equipe_id) f.equipe_id, f.joueur_id, j.nom_complet, f.poste_id, f.score_pepite_corrige
      FROM public.fact_saison f
      JOIN public.dim_joueurs j ON j.joueur_id = f.joueur_id
      WHERE f.saison_id = ${saison} AND f.est_u23 AND f.score_pepite_corrige IS NOT NULL
      ORDER BY f.equipe_id, f.score_pepite_corrige DESC
    )
    SELECT c.equipe_id, e.nom_complet AS club, l.nom_complet AS ligue, e.team_id_ss,
           (100.0 * COALESCE(c.minutes_jeunes, 0) / c.minutes)::float8 AS part,
           c.valeur::float8 AS valeur, m.joueur_id AS meilleur_id, m.nom_complet AS meilleur,
           m.poste_id AS meilleur_poste, m.score_pepite_corrige AS meilleur_score
    FROM clubs c
    JOIN medianes d ON d.ligue_id = c.ligue_id
    JOIN public.dim_equipes e ON e.equipe_id = c.equipe_id
    JOIN public.dim_ligues  l ON l.ligue_id = c.ligue_id
    LEFT JOIN meilleurs m ON m.equipe_id = c.equipe_id
    WHERE c.minutes > 0 AND c.minutes >= d.mediane / 2
    ORDER BY part DESC, club
    LIMIT 50
  `) as ClubJeunes[];
}

export type ClubListe = { equipe_id: number; nom: string; ligue: string };

/** Tous les clubs qui ont des joueurs, rangés par championnat. */
export async function getClubs(): Promise<ClubListe[]> {
  return (await query`
    SELECT e.equipe_id, e.nom_complet AS nom, l.nom_complet AS ligue
    FROM public.dim_equipes e
    JOIN public.dim_ligues l ON l.ligue_id = e.ligue_id
    WHERE EXISTS (SELECT 1 FROM public.fact_saison f WHERE f.equipe_id = e.equipe_id)
    ORDER BY l.rang_projet, e.nom_complet
  `) as ClubListe[];
}
