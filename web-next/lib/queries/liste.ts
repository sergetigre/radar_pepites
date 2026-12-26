import { query } from "@/lib/db";

export type JoueurListe = {
  joueur_id: number;
  joueur: string;
  poste_id: string;
  age: number;
  equipe: string;
  ligue: string;
  ligue_id: string;
  team_id_ss: number | null;
  saison_id: string;
  minutes: number;
  score: number | null;
  valeur_marchande: number | null;
};

/** Dernière saison notée de chaque joueur, sinon sa dernière saison tout
 *  court. Dans l'ordre demandé. */
export async function getJoueursListe(ids: number[]): Promise<JoueurListe[]> {
  if (ids.length === 0) return [];
  const rows = (await query`
    SELECT DISTINCT ON (f.joueur_id)
      f.joueur_id, j.nom_complet AS joueur, f.poste_id, f.age,
      f.equipes AS equipe, l.nom_complet AS ligue, f.ligue_id, e.team_id_ss,
      f.saison_id, f.minutes, f.score_pepite_corrige AS score, j.valeur_marchande
    FROM public.fact_saison f
    JOIN public.dim_joueurs j ON f.joueur_id = j.joueur_id
    JOIN public.dim_equipes e ON f.equipe_id = e.equipe_id
    JOIN public.dim_ligues  l ON f.ligue_id  = l.ligue_id
    WHERE f.joueur_id = ANY(${ids.map(String)}::text[])
    ORDER BY f.joueur_id, (f.score_pepite_corrige IS NULL), f.saison_id DESC
  `) as JoueurListe[];
  return ids.flatMap((id) => rows.find((r) => r.joueur_id === id) ?? []);
}
