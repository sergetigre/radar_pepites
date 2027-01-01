import { getParam } from "@/lib/filters";

// Score sur mesure : l'importance donnée à chaque statistique est dans l'URL,
// donc un classement se partage par son lien.
export const STATS_CHAMP = [
  "pct_goals_p90", "pct_xg_p90", "pct_npgoals_p90", "pct_npxg_p90", "pct_shots_p90", "pct_assists_p90", "pct_xag_p90", "pct_key_passes_p90",
  "pct_passes_tiers_p90", "pct_centres_p90", "pct_dribbles_p90", "pct_passes_pct", "pct_duels_sol_pct", "pct_duels_aeriens_pct",
  "pct_dribbles_subis_p90", "pct_recuperations_p90", "pct_gagnes_haut_p90", "pct_tackles_p90", "pct_interceptions_p90", "pct_degagements_p90",
] as const;
export const STATS_GK = [
  "pct_goals_prevented", "pct_save_pct", "pct_saves_p90", "pct_clean_sheets_pct", "pct_passes_pct", "pct_long_balls_pct",
  "pct_ballons_captes_p90", "pct_sorties_p90",
] as const;
export type StatPerso = (typeof STATS_CHAMP)[number] | (typeof STATS_GK)[number];
export type Poids = Partial<Record<StatPerso, number>>;

export const NIVEAUX = [0, 1, 2, 3] as const; // ignorée, un peu, important, essentiel

export const MODELES = {
  central: { pct_duels_aeriens_pct: 3, pct_duels_sol_pct: 2, pct_interceptions_p90: 2, pct_dribbles_subis_p90: 1, pct_passes_tiers_p90: 1 },
  buteur: { pct_goals_p90: 3, pct_xg_p90: 2, pct_shots_p90: 1 },
  createur: { pct_key_passes_p90: 3, pct_assists_p90: 2, pct_xag_p90: 2 },
  dribbleur: { pct_dribbles_p90: 3, pct_key_passes_p90: 1, pct_shots_p90: 1 },
  recuperateur: { pct_recuperations_p90: 3, pct_interceptions_p90: 2, pct_tackles_p90: 2, pct_duels_sol_pct: 1 },
  complet: { pct_goals_p90: 2, pct_assists_p90: 2, pct_dribbles_p90: 2, pct_tackles_p90: 2, pct_passes_pct: 1 },
} as const satisfies Record<string, Poids>;
export type Modele = keyof typeof MODELES;
const MODELE_GK: Poids = { pct_goals_prevented: 3, pct_save_pct: 2, pct_passes_pct: 1 };

/** Sans aucun réglage dans l'URL, un modèle sert d'exemple. */
export function lirePoids(sp: Record<string, string | string[] | undefined>, gardiens: boolean): Poids {
  const stats: readonly StatPerso[] = gardiens ? STATS_GK : STATS_CHAMP;
  const lus = stats.flatMap((s) => {
    const v = getParam(sp, s);
    return v === undefined ? [] : [[s, NIVEAUX.find((n) => String(n) === v) ?? 0] as const];
  });
  if (lus.length === 0) return gardiens ? MODELE_GK : MODELES.buteur;
  return Object.fromEntries(lus.filter(([, n]) => n > 0));
}

/** Moyenne des rangs du joueur à son poste, pondérée par les choix du
 *  visiteur. Null si plus de la moitié de ce qui compte est inconnue. */
export function scorePerso(rangs: Partial<Record<StatPerso, number | null>>, poids: Poids): number | null {
  const choisies = Object.entries(poids) as [StatPerso, number][];
  const total = choisies.reduce((s, [, p]) => s + p, 0);
  const connues = choisies.flatMap(([stat, p]) => {
    const rang = rangs[stat];
    return typeof rang === "number" ? [{ rang, p }] : [];
  });
  const connu = connues.reduce((s, c) => s + c.p, 0);
  if (total === 0 || connu < total / 2) return null;
  return connues.reduce((s, c) => s + c.rang * c.p, 0) / connu;
}
