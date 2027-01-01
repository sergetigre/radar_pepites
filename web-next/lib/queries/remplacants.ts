import { statsDuPoste } from "@/lib/charts-config";
import { query } from "@/lib/db";
import { completer } from "@/lib/queries/stats-avancees";
import { DEFAULT_AGE_MAX } from "@/lib/filters";
import { MINUTES_FIABLES, MINUTES_FIABLES_GARDIEN } from "@/lib/recherche";
import { comparerProfils, ressemblance, type CriteresRemplacant } from "@/lib/remplacants";

type Candidat = {
  joueur_id: number;
  joueur: string;
  age: number;
  equipe: string;
  ligue: string;
  ligue_id: string;
  team_id_ss: number | null;
  score: number | null;
  valeur_marchande: number | null;
  [rang: `pct_${string}`]: number | null;
};

// Un modèle doit lui-même être bon à son poste.
const SCORE_CONFIRME = 55;

export type Remplacant = Candidat & { ressemblance: number; communs: string[]; mieux: string[] };

/** Joueurs U23 du même poste et de la même saison qui ressemblent le plus au
 *  joueur (de tout âge), sur les stats utiles à ce poste. `confirmes` : les
 *  plus de 23 ans au lieu des jeunes. */
export async function trouverRemplacants(
  joueurId: number,
  saison: string,
  poste: string,
  c: CriteresRemplacant,
  n = 10,
  confirmes = false
): Promise<{ total: number; joueurs: Remplacant[] }> {
  const budget = c.budget === null ? null : Math.round(c.budget * 1_000_000);
  const lus = (await query`
    SELECT
      f.joueur_id, j.nom_complet AS joueur, f.age,
      f.equipes AS equipe, l.nom_complet AS ligue, f.ligue_id, e.team_id_ss,
      f.score_pepite_corrige AS score, j.valeur_marchande,
      f.pct_goals_p90, f.pct_xg_p90, f.pct_assists_p90, f.pct_xag_p90,
      f.pct_shots_p90, f.pct_tirs_cadres_p90, f.pct_key_passes_p90,
      f.pct_dribbles_p90, f.pct_tackles_p90, f.pct_interceptions_p90,
      f.pct_degagements_p90, f.pct_passes_pct,
      f.pct_saves_p90, f.pct_goals_prevented, f.pct_save_pct,
      f.pct_clean_sheets_pct, f.pct_long_balls_pct
    FROM public.fact_saison f
    JOIN public.dim_joueurs j ON f.joueur_id = j.joueur_id
    JOIN public.dim_equipes e ON f.equipe_id = e.equipe_id
    JOIN public.dim_ligues  l ON f.ligue_id  = l.ligue_id
    WHERE f.saison_id = ${saison} AND f.poste_id = ${poste}
      AND (f.joueur_id = ${joueurId}::text OR (
        f.minutes >= ${poste === "GK" ? MINUTES_FIABLES_GARDIEN : MINUTES_FIABLES}::int
        AND CASE WHEN ${confirmes}::boolean
          THEN f.age > ${DEFAULT_AGE_MAX}::int AND f.score_pepite_corrige >= ${SCORE_CONFIRME}::float8
          ELSE f.age <= ${Math.min(c.ageMax, DEFAULT_AGE_MAX)}::int END
        AND (${budget}::bigint IS NULL OR j.valeur_marchande <= ${budget}::bigint)
        AND (${c.ligue}::text = '' OR f.ligue_id = ${c.ligue}::text)
        AND (${c.pied}::text = '' OR j.pied_dominant IN (${c.pied}::text, 'Both'))
      ))
  `) as Candidat[];
  const rows = await completer(lus, saison, [poste]);

  const cible = rows.find((r) => r.joueur_id === joueurId);
  if (!cible) return { total: 0, joueurs: [] };
  const stats = statsDuPoste(poste);
  const proches = rows
    .filter((r) => r !== cible)
    .flatMap((r) => {
      const v = ressemblance(cible, r, stats);
      return v === null ? [] : [{ ...r, ressemblance: v, ...comparerProfils(cible, r, stats) }];
    })
    .sort((a, b) => b.ressemblance - a.ressemblance);
  return { total: proches.length, joueurs: proches.slice(0, n) };
}

/** Les trois joueurs confirmés qui jouent le plus comme ce jeune. */
export async function trouverConfirmes(joueurId: number, saison: string, poste: string): Promise<Remplacant[]> {
  const tous = { budget: null, ageMax: DEFAULT_AGE_MAX, ligue: "", pied: "" };
  return (await trouverRemplacants(joueurId, saison, poste, tous, 3, true)).joueurs;
}
