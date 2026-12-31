// Statistiques en plus de celles du Score : noms de Sofascore, dans l'ordre de
// la fiche. Collectées par etl/extract/datafc_stats_avancees.py.
export const STATS_JOUEUR = [
  "npGoals", "aerialDuelsWonPercentage", "groundDuelsWonPercentage", "possessionWonAttThird",
  "accurateFinalThirdPasses", "accurateCrosses", "wasFouled", "possessionLost", "dribbledPast", "errorLeadToShot",
] as const;
export const STATS_GARDIEN = ["savedShotsFromInsideTheBox", "highClaims", "successfulRunsOut", "errorLeadToShot"] as const;

export type StatAvancee = (typeof STATS_JOUEUR)[number] | (typeof STATS_GARDIEN)[number];

/** Moins il y en a, mieux c'est : le rang est inversé. */
export const A_EVITER: readonly StatAvancee[] = ["possessionLost", "dribbledPast", "errorLeadToShot"];
export const estPourcentage = (s: StatAvancee) => s.endsWith("Percentage");

/** `rang` : sur 100 parmi les joueurs du même poste, 100 étant toujours le meilleur. */
export type LigneAvancee = { stat: StatAvancee; valeur: number; rang: number };
