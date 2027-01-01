// Statistiques montrées en plus de celles du poste (lib/charts-config.ts) :
// noms de Sofascore, dans l'ordre de la fiche.
export const STATS_JOUEUR = ["wasFouled", "possessionLost", "errorLeadToShot"] as const;
export const STATS_GARDIEN = ["savedShotsFromInsideTheBox", "errorLeadToShot"] as const;

export type StatAvancee = (typeof STATS_JOUEUR)[number] | (typeof STATS_GARDIEN)[number];

/** Moins il y en a, mieux c'est : le rang est inversé. */
export const A_EVITER: readonly StatAvancee[] = ["possessionLost", "errorLeadToShot"];
/** `rang` : sur 100 parmi les joueurs du même poste, 100 étant toujours le meilleur. */
export type LigneAvancee = { stat: StatAvancee; valeur: number; rang: number };
