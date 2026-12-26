import { query } from "@/lib/db";

export type JoueurSearchResult = {
  joueur_id: number;
  joueur: string;
  equipe: string;
  ligue: string;
  ligue_id: string;
  poste_id: string;
  age: number;
  score_corrige: number | null;
  saison_id: string;
  joueur_saison: string;
};

// Portage de web/utils/db.py::search_joueurs() — deux écarts assumés par
// rapport au 1:1 : (1) recherche insensible aux accents via l'extension
// Postgres unaccent (ex. "Guela" trouve "Guéla Doué"), demandé
// explicitement par l'utilisateur après avoir constaté que Streamlit a la
// même limitation ; (2) ajout de "est_u23 = TRUE", absent côté Streamlit —
// gold.vue_score_pepite_ranking contient aussi les joueurs non-U23 (ex. le
// vrai Mohamed Salah, 34 ans), que la recherche remontait donc comme
// résultat sur un outil dédié aux U23.
export async function searchJoueurs(nom: string): Promise<JoueurSearchResult[]> {
  const rows = await query`
    SELECT DISTINCT
      joueur_id, joueur, equipe, ligue, ligue_id,
      poste_id, age, score_corrige, saison_id,
      CONCAT(joueur, ' — ', equipe, ' — ', saison_id) as joueur_saison
    FROM gold.vue_score_pepite_ranking
    WHERE est_u23 = TRUE
      AND unaccent(LOWER(joueur)) LIKE unaccent(LOWER(${"%" + nom + "%"}))
    ORDER BY joueur, saison_id DESC
    LIMIT 30
  `;
  return rows as JoueurSearchResult[];
}

export type GkSearchResult = {
  joueur_id: number;
  joueur: string;
  equipe: string;
  ligue_id: string;
  saison_id: string;
  joueur_saison: string;
};

// Portage de web/utils/db.py::search_gk() — mêmes écarts assumés que
// searchJoueurs() ci-dessus (unaccent + est_u23 = TRUE).
export async function searchGk(nom: string): Promise<GkSearchResult[]> {
  const rows = await query`
    SELECT DISTINCT
      f.joueur_id, j.nom_complet as joueur,
      e.nom_complet as equipe, f.ligue_id, f.saison_id,
      CONCAT(j.nom_complet, ' — ', e.nom_complet, ' — ', f.saison_id) as joueur_saison
    FROM public.fact_saison f
    JOIN public.dim_joueurs j ON f.joueur_id = j.joueur_id
    JOIN public.dim_equipes e ON f.equipe_id = e.equipe_id
    WHERE f.poste_id = 'GK' AND f.est_u23 = TRUE
      AND unaccent(LOWER(j.nom_complet)) LIKE unaccent(LOWER(${"%" + nom + "%"}))
    ORDER BY j.nom_complet, f.saison_id DESC
    LIMIT 30
  `;
  return rows as GkSearchResult[];
}

export type JoueurTrouve = {
  joueur_id: number;
  joueur: string;
  equipe: string;
  poste_id: string;
};

export type ClubTrouve = { equipe_id: number; club: string; ligue: string };

/** Clubs dont un mot du nom commence par le terme. */
export async function chercherClubs(terme: string): Promise<ClubTrouve[]> {
  const debut = `${terme.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await query`
    SELECT e.equipe_id, e.nom_complet AS club, l.nom_complet AS ligue
    FROM public.dim_equipes e
    JOIN public.dim_ligues l ON l.ligue_id = e.ligue_id
    WHERE (' ' || unaccent(LOWER(e.nom_complet))) LIKE ('% ' || unaccent(LOWER(${debut}::text)))
      AND EXISTS (SELECT 1 FROM public.fact_saison f WHERE f.equipe_id = e.equipe_id)
    ORDER BY LENGTH(e.nom_complet), e.nom_complet
    LIMIT 5
  `;
  return rows as ClubTrouve[];
}

// Recherche de l'en-tête : un résultat par joueur, gardiens compris, par nom
// de joueur ou de club. Le nom passe avant le club, puis les U23 avant les
// plus âgés (utiles pour leur trouver un remplaçant), puis le score.
export async function chercherPartout(terme: string): Promise<JoueurTrouve[]> {
  const motif = `%${terme.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await query`
    SELECT joueur_id, joueur, equipe, poste_id FROM (
      SELECT DISTINCT ON (f.joueur_id)
        f.joueur_id, j.nom_complet AS joueur, f.equipes AS equipe, f.poste_id, f.est_u23,
        -- meilleur score toutes saisons : celui de la saison en cours manque
        -- tant que le joueur a trop peu joué
        MAX(f.score_pepite_corrige) OVER (PARTITION BY f.joueur_id) AS score,
        unaccent(LOWER(j.nom_complet)) LIKE unaccent(LOWER(${motif}::text)) AS par_nom,
        unaccent(LOWER(f.equipes)) LIKE unaccent(LOWER(${motif}::text)) AS par_club
      FROM public.fact_saison f
      JOIN public.dim_joueurs j ON j.joueur_id = f.joueur_id
      ORDER BY f.joueur_id, f.saison_id DESC
    ) t
    WHERE par_nom OR par_club
    ORDER BY par_nom DESC, est_u23 DESC, score DESC NULLS LAST, joueur
    LIMIT 12
  `;
  return rows as JoueurTrouve[];
}
