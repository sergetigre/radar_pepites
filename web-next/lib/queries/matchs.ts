import { query } from "@/lib/db";

export type Match = {
  match_id: number;
  journee: number | null;
  debut: number; // millisecondes
  ligue: string;
  domicile_id: number;
  domicile: string;
  exterieur_id: number;
  exterieur: string;
  buts_domicile: number;
  buts_exterieur: number;
};

/** Performance d'un joueur dans un match. */
export type Prestation = {
  joueur_id: number;
  nom: string;
  poste_id: string | null; // null : le joueur n'a pas de fiche cette saison
  a_domicile: boolean;
  titulaire: boolean;
  minutes: number;
  note: number | null;
  buts: number;
  passes_dec: number;
  tirs: number;
  xg: number | null;
  passes_cles: number;
  dribbles: number;
  tacles: number;
  interceptions: number;
  arrets: number;
  buts_evites: number | null;
};

/** Les tables sont créées par la première collecte (datafc_matchs.py). */
export async function matchsCollectes(): Promise<boolean> {
  const [{ pret }] = await query<{ pret: boolean }>`SELECT to_regclass('public.matchs_joueurs') IS NOT NULL AS pret`;
  return pret;
}

export type Marqueur = { nom: string; a_domicile: boolean; buts: number; passes: number };

/** Les matchs les plus récents, d'un championnat ou d'un club. Buteurs et
 *  passeurs dans l'ordre des buts. */
export async function getMatchs({ ligue = null, equipe = null, limite }: { ligue?: string | null; equipe?: number | null; limite: number }) {
  if (!(await matchsCollectes())) return [];
  return query<Match & { marqueurs: Marqueur[] | null }>`
    SELECT m.match_id, m.journee, (EXTRACT(EPOCH FROM m.debut) * 1000)::float8 AS debut,
           l.nom_complet AS ligue, m.domicile_id, m.domicile, m.exterieur_id, m.exterieur,
           m.buts_domicile, m.buts_exterieur,
           (SELECT json_agg(json_build_object('nom', p.nom, 'a_domicile', p.a_domicile, 'buts', p.buts, 'passes', p.passes_dec)
                            ORDER BY p.buts DESC, p.passes_dec DESC, p.nom)
            FROM public.matchs_joueurs p WHERE p.match_id = m.match_id AND (p.buts > 0 OR p.passes_dec > 0)) AS marqueurs
    FROM public.matchs m
    JOIN public.dim_ligues l ON l.ligue_id = m.ligue_id
    WHERE (${ligue}::text IS NULL OR m.ligue_id = ${ligue}::text)
      AND (${equipe}::text IS NULL OR ${equipe}::text IN (m.domicile_id, m.exterieur_id))
    ORDER BY m.debut DESC, m.match_id LIMIT ${limite}::int
  `;
}

export async function getMatch(id: number): Promise<{ match: Match & { saison: string }; joueurs: Prestation[] } | null> {
  if (!(await matchsCollectes())) return null;
  const [matchs, joueurs] = await Promise.all([
    query<Match & { saison: string }>`
      SELECT m.match_id, m.journee, m.saison_id AS saison, (EXTRACT(EPOCH FROM m.debut) * 1000)::float8 AS debut,
             l.nom_complet AS ligue, m.domicile_id, m.domicile, m.exterieur_id, m.exterieur,
             m.buts_domicile, m.buts_exterieur
      FROM public.matchs m JOIN public.dim_ligues l ON l.ligue_id = m.ligue_id
      WHERE m.match_id = ${id}::bigint
    `,
    query<Prestation>`
      SELECT p.*, f.poste_id
      FROM public.matchs_joueurs p
      JOIN public.matchs m ON m.match_id = p.match_id
      LEFT JOIN public.fact_saison f ON f.joueur_id = p.joueur_id AND f.saison_id = m.saison_id
      WHERE p.match_id = ${id}::bigint
      ORDER BY p.titulaire DESC, p.note DESC NULLS LAST, p.minutes DESC
    `,
  ]);
  return matchs.length > 0 ? { match: matchs[0], joueurs } : null;
}

/** Les matchs collectés d'un joueur dans la saison, le plus récent d'abord. */
export async function getMatchsJoueur(joueur: number, saison: string): Promise<(Match & Prestation)[]> {
  if (!(await matchsCollectes())) return [];
  return query<Match & Prestation>`
    SELECT p.*, (EXTRACT(EPOCH FROM m.debut) * 1000)::float8 AS debut, m.journee,
           m.domicile_id, m.domicile, m.exterieur_id, m.exterieur, m.buts_domicile, m.buts_exterieur
    FROM public.matchs_joueurs p JOIN public.matchs m ON m.match_id = p.match_id
    WHERE p.joueur_id = ${joueur}::text AND m.saison_id = ${saison}
    ORDER BY m.debut DESC
  `;
}

export type Forme = {
  joueur_id: number;
  joueur: string;
  poste_id: string;
  age: number;
  equipe: string;
  team_id_ss: number | null;
  saison: string;
  matchs: number;
  minutes: number;
  buts: number;
  passes_dec: number;
  xg: number | null;
  note: number | null;
};

export const TRIS = ["decisif", "note"] as const;
export type Tri = (typeof TRIS)[number];
export const MINUTES_FORME = 180; // l'équivalent de deux matchs

/** Note moyenne des 5 derniers matchs, par joueur assez utilisé. */
export async function getNotesForme(saison: string): Promise<{ joueur_id: number; forme: number }[]> {
  if (!(await matchsCollectes())) return [];
  return query<{ joueur_id: number; forme: number }>`
    WITH derniers AS (
      SELECT p.joueur_id, p.minutes, p.note, ROW_NUMBER() OVER (PARTITION BY p.joueur_id ORDER BY m.debut DESC) AS rang
      FROM public.matchs_joueurs p JOIN public.matchs m ON m.match_id = p.match_id
      WHERE m.saison_id = ${saison}
    )
    SELECT joueur_id, AVG(note)::float8 AS forme FROM derniers WHERE rang <= 5
    GROUP BY joueur_id HAVING SUM(minutes) >= ${MINUTES_FORME}::int AND AVG(note) IS NOT NULL
  `;
}

/** Bilan des 5 derniers matchs joués par chaque joueur. */
export async function getForme(ligue: string | null, ageMax: number, tri: Tri, limite: number): Promise<Forme[]> {
  if (!(await matchsCollectes())) return [];
  return query<Forme>`
    WITH derniers AS (
      SELECT p.*, m.saison_id, ROW_NUMBER() OVER (PARTITION BY p.joueur_id ORDER BY m.debut DESC) AS rang
      FROM public.matchs_joueurs p JOIN public.matchs m ON m.match_id = p.match_id
      WHERE m.saison_id = (SELECT MAX(saison_id) FROM public.matchs)
        AND (${ligue}::text IS NULL OR m.ligue_id = ${ligue}::text)
    ), bilan AS (
      SELECT joueur_id, saison_id, COUNT(*)::int AS matchs, SUM(minutes)::int AS minutes, SUM(buts)::int AS buts,
             SUM(passes_dec)::int AS passes_dec, SUM(xg) AS xg, AVG(note) AS note
      FROM derniers WHERE rang <= 5 GROUP BY joueur_id, saison_id HAVING SUM(minutes) >= ${MINUTES_FORME}::int
    )
    SELECT b.*, b.saison_id AS saison, j.nom_complet AS joueur, f.poste_id, f.age, e.nom_complet AS equipe, e.team_id_ss
    FROM bilan b
    JOIN public.fact_saison f ON f.joueur_id = b.joueur_id AND f.saison_id = b.saison_id
    JOIN public.dim_joueurs j ON j.joueur_id = b.joueur_id
    JOIN public.dim_equipes e ON e.equipe_id = f.equipe_id
    WHERE f.age <= ${ageMax}::int
    ORDER BY CASE WHEN ${tri}::text = 'decisif' THEN b.buts + b.passes_dec END DESC, b.note DESC NULLS LAST, b.minutes DESC
    LIMIT ${limite}::int
  `;
}
