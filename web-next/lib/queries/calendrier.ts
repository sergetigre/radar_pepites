import { query } from "@/lib/db";

export type ProchainMatch = {
  match_id: number;
  debut: number; // millisecondes
  a_domicile: boolean;
  adversaire: string;
  adversaire_id: number;
  journee: number | null;
};

/** La table est créée par la collecte (datafc_matchs.py), en même temps que
 *  celles des matchs joués. */
async function calendrierCollecte(): Promise<boolean> {
  const [{ pret }] = await query<{ pret: boolean }>`SELECT to_regclass('public.prochains_matchs') IS NOT NULL AS pret`;
  return pret;
}

/** Les prochains matchs de championnat d'un club, le plus proche d'abord. */
export async function getProchainsMatchsClub(club: number, limite: number): Promise<ProchainMatch[]> {
  if (!(await calendrierCollecte())) return [];
  return query<ProchainMatch>`
    SELECT match_id, (EXTRACT(EPOCH FROM debut) * 1000)::float8 AS debut, journee,
           domicile_id = ${club}::text AS a_domicile,
           CASE WHEN domicile_id = ${club}::text THEN exterieur ELSE domicile END AS adversaire,
           CASE WHEN domicile_id = ${club}::text THEN exterieur_id ELSE domicile_id END AS adversaire_id
    FROM public.prochains_matchs
    WHERE ${club}::text IN (domicile_id, exterieur_id) AND debut > NOW()
    ORDER BY debut LIMIT ${limite}::int
  `;
}

/** Même chose pour des joueurs. Leur club : celui de leur dernier match (à jour
 *  après un transfert), sinon celui de la saison en cours. */
export async function getProchainsMatchs(joueurs: number[], parJoueur: number): Promise<(ProchainMatch & { joueur_id: number })[]> {
  if (joueurs.length === 0 || !(await calendrierCollecte())) return [];
  return query<ProchainMatch & { joueur_id: number }>`
    WITH clubs AS (
      SELECT j.id AS joueur_id, COALESCE(
        (SELECT CASE WHEN p.a_domicile THEN m.domicile_id ELSE m.exterieur_id END
         FROM public.matchs_joueurs p JOIN public.matchs m ON m.match_id = p.match_id
         WHERE p.joueur_id = j.id AND m.saison_id = s.saison_id ORDER BY m.debut DESC LIMIT 1),
        (SELECT e.team_id_ss::text FROM public.fact_saison f JOIN public.dim_equipes e ON e.equipe_id = f.equipe_id
         WHERE f.joueur_id = j.id AND f.saison_id = s.saison_id)
      ) AS club
      FROM UNNEST(${joueurs.map(String)}::text[]) AS j(id)
      CROSS JOIN (SELECT MAX(saison_id) AS saison_id FROM public.fact_saison) s
    )
    SELECT c.joueur_id, p.match_id, (EXTRACT(EPOCH FROM p.debut) * 1000)::float8 AS debut, p.journee,
           p.domicile_id = c.club AS a_domicile,
           CASE WHEN p.domicile_id = c.club THEN p.exterieur ELSE p.domicile END AS adversaire,
           CASE WHEN p.domicile_id = c.club THEN p.exterieur_id ELSE p.domicile_id END AS adversaire_id
    FROM clubs c
    CROSS JOIN LATERAL (
      SELECT * FROM public.prochains_matchs
      WHERE c.club IN (domicile_id, exterieur_id) AND debut > NOW()
      ORDER BY debut LIMIT ${parJoueur}::int
    ) p
    ORDER BY p.debut
  `;
}
