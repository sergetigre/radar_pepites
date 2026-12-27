// « Empreinte » d'un joueur : ses rangs sur 100 à son poste, en barres autour
// d'un cercle, rangés par famille de stats. Client-safe.
export type Part = { stat: string; rang: number };
export type Famille = { cle: "finition" | "creation" | "defense" | "arrets" | "jeu"; couleur: string; parts: Part[] };

const JOUEUR: [Famille["cle"], string, string[]][] = [
  ["finition", "#c9f04d", ["pct_goals_p90", "pct_xg_p90", "pct_shots_p90"]],
  ["creation", "#8fb0ff", ["pct_assists_p90", "pct_xag_p90", "pct_key_passes_p90", "pct_dribbles_p90", "pct_passes_pct"]],
  ["defense", "#f0935c", ["pct_tackles_p90", "pct_interceptions_p90", "pct_degagements_p90"]],
];
const GARDIEN: typeof JOUEUR = [
  ["arrets", "#c9f04d", ["pct_save_pct", "pct_saves_p90", "pct_goals_prevented"]],
  ["jeu", "#8fb0ff", ["pct_clean_sheets_pct", "pct_long_balls_pct"]],
];

/** Une stat inconnue est absente, pas à zéro. */
export function familles(row: object, gardien: boolean): Famille[] {
  const rangs = row as Record<string, unknown>;
  return (gardien ? GARDIEN : JOUEUR)
    .map(([cle, couleur, stats]) => ({
      cle,
      couleur,
      parts: stats.flatMap((stat) => (typeof rangs[stat] === "number" ? [{ stat, rang: rangs[stat] as number }] : [])),
    }))
    .filter((f) => f.parts.length > 0);
}
