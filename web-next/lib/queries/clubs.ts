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
