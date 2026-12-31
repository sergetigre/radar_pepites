import { query } from "@/lib/db";

// Deux relevés à moins de cinq jours d'écart ne montrent pas une semaine.
const JOURS_MINIMUM = 5;

export type Releve = {
  jour: string; // AAAA-MM-JJ
  minutes: number;
  buts: number | null;
  passes_dec: number | null;
  score: number | null;
};

/** Relevés successifs d'un joueur dans la saison, du plus ancien au plus récent. */
export async function getReleves(joueurId: number, saison: string): Promise<Releve[]> {
  return (await query`
    SELECT collecte_le::text AS jour, minutes, buts, passes_dec,
           -- Une note d'un ancien calcul ne se compare pas aux suivantes.
           CASE WHEN to_jsonb(h)->'methode' IS NOT DISTINCT FROM
             (SELECT to_jsonb(d)->'methode' FROM public.fact_saison_historique d WHERE d.saison_id = h.saison_id
              ORDER BY d.collecte_le DESC LIMIT 1) THEN score_pepite_corrige END AS score
    FROM public.fact_saison_historique h
    WHERE joueur_id = ${joueurId}::text AND saison_id = ${saison}
    ORDER BY collecte_le DESC LIMIT 20
  `).reverse() as Releve[];
}

export type Valeur = { jour: string; valeur: number };

export async function getValeurs(joueurId: number): Promise<Valeur[]> {
  return (await query`
    SELECT releve_le::text AS jour, valeur_marchande::float8 AS valeur
    FROM public.valeur_marchande_historique
    WHERE joueur_id = ${joueurId}::text
    ORDER BY releve_le DESC LIMIT 60
  `).reverse() as Valeur[];
}

export type Mouvement = {
  joueur_id: number;
  joueur: string;
  equipe: string;
  poste_id: string;
  team_id_ss: number | null;
  score: number;
  ecart: number;
  depuis: string;
};

/** Plus fortes hausses et baisses du Score Pépite depuis le relevé précédent,
 *  chez les 23 ans et moins qui ont joué entre les deux. */
export async function getSemaine(saison: string, ligues: string[], ageMax: number, n = 5): Promise<{ hausses: Mouvement[]; baisses: Mouvement[] }> {
  const rows = (await query`
    WITH dernier AS (
      SELECT MAX(collecte_le) AS jour FROM public.fact_saison_historique WHERE saison_id = ${saison}
    ), avant AS (
      SELECT MAX(collecte_le) AS jour FROM public.fact_saison_historique
      WHERE saison_id = ${saison} AND collecte_le <= (SELECT jour FROM dernier) - ${JOURS_MINIMUM}::int
    )
    SELECT h.joueur_id, j.nom_complet AS joueur, e.nom_complet AS equipe, h.poste_id, e.team_id_ss,
           h.score_pepite_corrige AS score, h.score_pepite_corrige - a.score_pepite_corrige AS ecart,
           a.collecte_le::text AS depuis
    FROM public.fact_saison_historique h
    JOIN public.fact_saison_historique a
      ON a.joueur_id = h.joueur_id AND a.saison_id = h.saison_id AND a.collecte_le = (SELECT jour FROM avant)
    JOIN public.dim_joueurs j ON j.joueur_id = h.joueur_id
    JOIN public.dim_equipes e ON e.equipe_id = h.equipe_id
    WHERE h.saison_id = ${saison} AND h.collecte_le = (SELECT jour FROM dernier)
      AND h.age <= ${ageMax}::int AND h.ligue_id = ANY(${ligues}::text[])
      AND to_jsonb(h)->'methode' IS NOT DISTINCT FROM to_jsonb(a)->'methode' -- même calcul de la note
      AND h.poste_id = a.poste_id AND h.minutes > a.minutes
      AND ABS(h.score_pepite_corrige - a.score_pepite_corrige) >= 1
    ORDER BY ecart DESC
  `) as Mouvement[];
  return {
    hausses: rows.filter((r) => r.ecart > 0).slice(0, n),
    baisses: rows.filter((r) => r.ecart < 0).slice(-n).reverse(),
  };
}
