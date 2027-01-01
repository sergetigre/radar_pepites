import { query } from "@/lib/db";
import { getNotesForme } from "@/lib/queries/matchs";
import { avancees, completer } from "@/lib/queries/stats-avancees";
import {
  MINUTES_FIABLES, MINUTES_FIABLES_GARDIEN, PAR_PAGE, reperes, STATS, STATS_AVANCEES, type Recherche, type Stat,
} from "@/lib/recherche";

export type ResultatRecherche = {
  joueur_id: number;
  joueur: string;
  equipes: string;
  team_id_ss: number | null;
  player_id_ss: number | null;
  ligue_id: string;
  ligue: string;
  poste_id: string;
  age: number;
  nationalite_principale: string | null;
  pied_dominant: string | null;
  taille_cm: number | null;
  minutes: number;
  score: number | null;
  valeur_marchande: number | null;
  valeur_maj: string | null;
  fin_contrat: string | null;
  forme: number | null; // lue seulement si elle sert à filtrer ou à trier
  total: number;
} & Record<Stat, number | null>;

// Recherche recruteur : un joueur U23 par ligne, un critère à null est ignoré.
// Un seuil posé sur une donnée absente écarte le joueur (on ne peut pas
// affirmer qu'il remplit le critère). SQL statique : seules les valeurs
// viennent de l'URL, toujours en paramètres.
// Dès qu'une stat sert à filtrer, trier ou placer un point, les joueurs au
// temps de jeu trop court sont écartés (ou classés après les autres pour un
// tri), sauf si l'utilisateur a fixé lui-même un minimum de minutes.
// `limite` : la page affiche PAR_PAGE lignes, le graphique et l'export plus.
export async function rechercherJoueurs(
  r: Recherche,
  limite = PAR_PAGE
): Promise<ResultatRecherche[]> {
  if (r.ligues.length === 0 || r.postes.length === 0) return [];
  if (r.nationalites !== null && r.nationalites.length === 0) return [];
  const auto = r.minutesMin === null;
  const ecarterPeuJoue = auto && (r.vue === "graphique" || Object.keys(r.stats).length > 0);
  const peuJoueALaFin = auto && (STATS as readonly string[]).includes(r.tri);
  const notes = r.formeMin !== null || r.tri === "forme" ? await getNotesForme(r.saison) : [];
  const seuils = Object.fromEntries(STATS_AVANCEES.flatMap((s) => (r.stats[s] === undefined ? [] : [[s, r.stats[s]]])));
  // Les statistiques avancées ne sont jointes que pour filtrer ou trier : pour
  // les seules lignes affichées, `completer` est bien plus rapide.
  const jointes = [...Object.keys(seuils), r.tri].filter((s) => (STATS_AVANCEES as readonly string[]).includes(s));
  const rows = await query<ResultatRecherche>`
    SELECT
      f.joueur_id, j.nom_complet AS joueur, f.equipes, e.team_id_ss, j.player_id_ss,
      f.ligue_id, l.nom_complet AS ligue, f.poste_id, f.age,
      j.nationalite_principale, j.pied_dominant, j.taille_cm,
      f.minutes, f.score_pepite_corrige AS score,
      j.valeur_marchande, j.valeur_maj::text AS valeur_maj,
      to_jsonb(j)->>'fin_contrat' AS fin_contrat, -- absent tant que la colonne n'existe pas
      fm.forme,
      f.buts_p90, f.xg_p90, f.passes_dec_p90, f.xag_p90, f.key_passes_p90,
      f.dribbles_p90, f.tackles_p90, f.interceptions_p90, f.passes_pct,
      f.saves_p90, f.goals_prevented,
      f.pct_goals_p90, f.pct_xg_p90, f.pct_assists_p90, f.pct_xag_p90, f.pct_key_passes_p90,
      f.pct_dribbles_p90, f.pct_tackles_p90, f.pct_interceptions_p90, f.pct_passes_pct,
      f.pct_saves_p90, f.pct_goals_prevented,
      COUNT(*) OVER ()::int AS total
    FROM public.fact_saison f
    JOIN public.dim_joueurs j ON j.joueur_id = f.joueur_id
    JOIN public.dim_equipes e ON e.equipe_id = f.equipe_id
    JOIN public.dim_ligues  l ON l.ligue_id  = f.ligue_id
    LEFT JOIN ${avancees(r.saison, jointes.length ? r.postes : [], jointes)} av ON av.joueur_id = f.joueur_id
    LEFT JOIN UNNEST(${notes.map((n) => String(n.joueur_id))}::text[], ${notes.map((n) => n.forme)}::float8[])
      AS fm(joueur_id, forme) ON fm.joueur_id = f.joueur_id
    WHERE f.est_u23 AND f.saison_id = ${r.saison}
      AND f.ligue_id = ANY(${r.ligues}::text[]) AND f.poste_id = ANY(${r.postes}::text[])
      AND (${r.nationalites}::text[] IS NULL OR j.nationalite_principale = ANY(${r.nationalites}::text[]))
      AND (${r.pied}::text IS NULL OR j.pied_dominant = ${r.pied}::text)
      AND (${r.ageMin}::int IS NULL OR f.age >= ${r.ageMin}::int)
      AND (${r.ageMax}::int IS NULL OR f.age <= ${r.ageMax}::int)
      AND (${r.tailleMin}::int IS NULL OR j.taille_cm >= ${r.tailleMin}::int)
      AND (${r.minutesMin}::int IS NULL OR f.minutes >= ${r.minutesMin}::int)
      AND (NOT ${ecarterPeuJoue}::boolean OR f.minutes >=
        CASE WHEN f.poste_id = 'GK' THEN ${MINUTES_FIABLES_GARDIEN}::int ELSE ${MINUTES_FIABLES}::int END)
      AND (${r.scoreMin}::float8 IS NULL OR f.score_pepite_corrige >= ${r.scoreMin}::float8)
      AND (${r.formeMin}::float8 IS NULL OR fm.forme >= ${r.formeMin}::float8)
      AND (${r.valeurMin}::bigint IS NULL OR j.valeur_marchande >= ${r.valeurMin}::bigint)
      AND (${r.valeurMax}::bigint IS NULL OR j.valeur_marchande <= ${r.valeurMax}::bigint)
      AND (${r.contrat}::int IS NULL OR (to_jsonb(j)->>'fin_contrat')::date
        BETWEEN CURRENT_DATE AND CURRENT_DATE + MAKE_INTERVAL(months => ${r.contrat}::int))
      AND (${r.stats.buts_p90 ?? null}::float8 IS NULL OR f.buts_p90 >= ${r.stats.buts_p90 ?? null}::float8)
      AND (${r.stats.xg_p90 ?? null}::float8 IS NULL OR f.xg_p90 >= ${r.stats.xg_p90 ?? null}::float8)
      AND (${r.stats.passes_dec_p90 ?? null}::float8 IS NULL OR f.passes_dec_p90 >= ${r.stats.passes_dec_p90 ?? null}::float8)
      AND (${r.stats.xag_p90 ?? null}::float8 IS NULL OR f.xag_p90 >= ${r.stats.xag_p90 ?? null}::float8)
      AND (${r.stats.key_passes_p90 ?? null}::float8 IS NULL OR f.key_passes_p90 >= ${r.stats.key_passes_p90 ?? null}::float8)
      AND (${r.stats.dribbles_p90 ?? null}::float8 IS NULL OR f.dribbles_p90 >= ${r.stats.dribbles_p90 ?? null}::float8)
      AND (${r.stats.tackles_p90 ?? null}::float8 IS NULL OR f.tackles_p90 >= ${r.stats.tackles_p90 ?? null}::float8)
      AND (${r.stats.interceptions_p90 ?? null}::float8 IS NULL OR f.interceptions_p90 >= ${r.stats.interceptions_p90 ?? null}::float8)
      AND (${r.stats.passes_pct ?? null}::float8 IS NULL OR f.passes_pct >= ${r.stats.passes_pct ?? null}::float8)
      AND (${r.stats.saves_p90 ?? null}::float8 IS NULL OR f.saves_p90 >= ${r.stats.saves_p90 ?? null}::float8)
      AND (${r.stats.goals_prevented ?? null}::float8 IS NULL OR f.goals_prevented >= ${r.stats.goals_prevented ?? null}::float8)
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_each_text(${JSON.stringify(seuils)}::jsonb) s
        WHERE COALESCE((av.a->>s.key)::float8 < s.value::float8, TRUE))
    ORDER BY
      ${peuJoueALaFin}::boolean AND f.minutes <
        CASE WHEN f.poste_id = 'GK' THEN ${MINUTES_FIABLES_GARDIEN}::int ELSE ${MINUTES_FIABLES}::int END,
      CASE ${r.tri}::text
        WHEN 'score' THEN f.score_pepite_corrige
        WHEN 'valeur_asc' THEN -j.valeur_marchande
        WHEN 'valeur_desc' THEN j.valeur_marchande
        WHEN 'age' THEN -f.age
        WHEN 'minutes' THEN f.minutes
        WHEN 'forme' THEN fm.forme
        WHEN 'buts_p90' THEN f.buts_p90
        WHEN 'xg_p90' THEN f.xg_p90
        WHEN 'passes_dec_p90' THEN f.passes_dec_p90
        WHEN 'xag_p90' THEN f.xag_p90
        WHEN 'key_passes_p90' THEN f.key_passes_p90
        WHEN 'dribbles_p90' THEN f.dribbles_p90
        WHEN 'tackles_p90' THEN f.tackles_p90
        WHEN 'interceptions_p90' THEN f.interceptions_p90
        WHEN 'passes_pct' THEN f.passes_pct
        WHEN 'saves_p90' THEN f.saves_p90
        WHEN 'goals_prevented' THEN f.goals_prevented
        ELSE (av.a->>${r.tri}::text)::float8
      END DESC NULLS LAST,
      f.score_pepite_corrige DESC NULLS LAST, f.joueur_id
    LIMIT ${limite} OFFSET ${(r.page - 1) * PAR_PAGE}
  `;
  // Le tableau n'a besoin que de ses colonnes ; le graphique et l'export, de tout.
  return completer(rows, r.saison, r.postes, limite > PAR_PAGE ? null : [...reperes(r.postes), ...jointes]);
}

/** Vrai dès que des fins de contrat ont été collectées. */
export async function contratsConnus(): Promise<boolean> {
  return (await query`
    SELECT 1 FROM public.dim_joueurs j WHERE to_jsonb(j)->>'fin_contrat' IS NOT NULL LIMIT 1
  `).length > 0;
}
