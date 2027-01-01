// Colonne de percentile (0 à 100, parmi les joueurs du même poste et de la
// même saison) associée à chaque stat. Absente sous le seuil de temps de jeu.
const COL_RANG: Record<string, string> = {
  buts_p90: "pct_goals_p90",
  xg_p90: "pct_xg_p90",
  tirs_p90: "pct_shots_p90",
  tirs_cadres_p90: "pct_tirs_cadres_p90",
  degagements_p90: "pct_degagements_p90",
  passes_dec_p90: "pct_assists_p90",
  xag_p90: "pct_xag_p90",
  key_passes_p90: "pct_key_passes_p90",
  dribbles_p90: "pct_dribbles_p90",
  tackles_p90: "pct_tackles_p90",
  interceptions_p90: "pct_interceptions_p90",
  passes_pct: "pct_passes_pct",
  saves_p90: "pct_saves_p90",
  goals_prevented: "pct_goals_prevented",
  save_pct: "pct_save_pct",
  clean_sheets_pct: "pct_clean_sheets_pct",
  long_balls_pct: "pct_long_balls_pct",
  npgoals_p90: "pct_npgoals_p90",
  npxg_p90: "pct_npxg_p90",
  passes_tiers_p90: "pct_passes_tiers_p90",
  centres_p90: "pct_centres_p90",
  recuperations_p90: "pct_recuperations_p90",
  gagnes_haut_p90: "pct_gagnes_haut_p90",
  dribbles_subis_p90: "pct_dribbles_subis_p90",
  duels_sol_pct: "pct_duels_sol_pct",
  duels_aeriens_pct: "pct_duels_aeriens_pct",
  ballons_captes_p90: "pct_ballons_captes_p90",
  sorties_p90: "pct_sorties_p90",
};

export function lireRang(row: object, stat: string): number | null {
  const v = (row as Record<string, unknown>)[COL_RANG[stat] ?? ""];
  return typeof v === "number" ? v : null;
}

/** Moins il y en a, mieux c'est : la valeur la plus basse est la meilleure. */
export const MOINS_EST_MIEUX = ["dribbles_subis_p90"];

const COL_STAT = Object.fromEntries(Object.entries(COL_RANG).map(([stat, pct]) => [pct, stat]));
export const colonneStat = (pct: string): string | undefined => COL_STAT[pct];

// Point fort : dans les 25 % les plus hauts au poste. Point faible : dans les
// 30 % les plus bas. Arrondi comme à l'écran.
export const estFort = (rang: number) => Math.round(rang) >= 75;
export const estFaible = (rang: number) => Math.round(rang) <= 30;
