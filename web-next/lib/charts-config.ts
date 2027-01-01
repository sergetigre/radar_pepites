import { poidsDuPoste } from "@/lib/score";

// Stats qui comptent à chaque poste, les plus importantes d'abord : celles du
// Score Pépite. Elles seules forment le radar de la fiche et donnent des points
// forts et des points faibles : on ne reproche pas à un ailier ses dégagements,
// ni à un défenseur central ses buts.
// CM regroupe aussi les milieux défensifs (le pipeline ne les distingue pas).
export function statsDuPoste(poste: string): string[] {
  const poids = Object.entries(poidsDuPoste(poste));
  return poids.length ? poids.sort((a, b) => b[1] - a[1]).map(([stat]) => stat) : statsDuPoste("CM");
}

// Portage de web/pages/03_Comparaison.py::ALL_STATS_COMPARE — liste des
// stats proposées au sélecteur (4 à 8) pour le radar de comparaison libre.
// Clés traduites (⚽/🎯/🛡️ + radar.offensive/passing/defense) plutôt que du
// texte FR en dur, pour rester cohérent entre les 3 langues.
export const ALL_STATS_COMPARE_KEYS = ["offensive", "passing", "defense"] as const;
export const ALL_STATS_COMPARE: Record<(typeof ALL_STATS_COMPARE_KEYS)[number], string[]> = {
  offensive: ["pct_goals_p90", "pct_npgoals_p90", "pct_xg_p90", "pct_npxg_p90", "pct_assists_p90", "pct_xag_p90", "pct_shots_p90"],
  passing: ["pct_key_passes_p90", "pct_passes_pct", "pct_passes_tiers_p90", "pct_centres_p90", "pct_dribbles_p90"],
  defense: [
    "pct_tackles_p90", "pct_interceptions_p90", "pct_degagements_p90", "pct_recuperations_p90", "pct_gagnes_haut_p90",
    "pct_duels_sol_pct", "pct_duels_aeriens_pct", "pct_dribbles_subis_p90",
  ],
};
/** Stats à comparer d'abord : celles du poste, si les joueurs ont les mêmes. */
export function statsAComparer(postes: string[]): string[] {
  const [premier, ...autres] = postes.map(statsDuPoste);
  return autres.every((s) => s.join() === premier.join())
    ? premier
    : ["pct_npgoals_p90", "pct_xag_p90", "pct_key_passes_p90", "pct_dribbles_p90", "pct_passes_tiers_p90", "pct_recuperations_p90", "pct_duels_sol_pct"];
}
export const ALL_STATS_COMPARE_ICONS: Record<(typeof ALL_STATS_COMPARE_KEYS)[number], string> = {
  offensive: "⚽",
  passing: "🎯",
  defense: "🛡️",
};

export const RADAR_LABELS: Record<string, string> = {
  pct_goals_p90: "Buts/90",
  pct_xg_p90: "xG/90",
  pct_assists_p90: "Assists/90",
  pct_xag_p90: "xAG/90",
  pct_shots_p90: "Tirs/90",
  pct_tirs_cadres_p90: "Tirs cadrés",
  pct_key_passes_p90: "Key Passes/90",
  pct_dribbles_p90: "Dribbles/90",
  pct_tackles_p90: "Tacles/90",
  pct_interceptions_p90: "Interceptions/90",
  pct_degagements_p90: "Dégagements/90",
  pct_passes_pct: "Précision passes",
  pct_saves_p90: "Arrêts/90",
  pct_goals_prevented: "Buts évités",
  pct_save_pct: "% Arrêts",
  pct_clean_sheets_pct: "Clean sheets",
  pct_long_balls_pct: "Passes longues",
};
