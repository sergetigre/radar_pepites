import { SECTEURS } from "@/lib/club";

// Bonnes affaires : un joueur dont la valeur est très inférieure à celle des
// jeunes du même secteur de jeu et de même niveau, tous championnats confondus.
export const SCORE_MINIMUM = 55;
const PROCHES = 10; // joueurs comparés
const PROCHES_MINIMUM = 6;
const ECART_SCORE = 8; // au-delà, ce n'est plus « le même niveau »
const PART_MAXIMUM = 0.5; // au moins deux fois moins cher

type Evalue = { joueur_id: number; poste_id: string; score: number; valeur_marchande: number };
export type Affaire<T> = T & { reference: number; part: number };

const secteur = (poste: string) =>
  Object.entries(SECTEURS).find(([, postes]) => (postes as readonly string[]).includes(poste))?.[0];

function mediane(valeurs: number[]): number {
  const v = [...valeurs].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Valeur médiane des joueurs les plus proches en Score, sans le joueur
 *  lui-même. Null s'il y en a trop peu pour comparer. */
export function valeurDeReference(joueur: Evalue, tous: Evalue[]): number | null {
  const s = secteur(joueur.poste_id);
  if (!s) return null;
  const ecart = (j: Evalue) => Math.abs(j.score - joueur.score);
  const proches = tous
    .filter((j) => j.joueur_id !== joueur.joueur_id && secteur(j.poste_id) === s && ecart(j) <= ECART_SCORE)
    .sort((a, b) => ecart(a) - ecart(b))
    .slice(0, PROCHES);
  return proches.length < PROCHES_MINIMUM ? null : mediane(proches.map((j) => j.valeur_marchande));
}

/** Les plus gros écarts en euros d'abord. */
export function bonnesAffaires<T extends Evalue>(tous: T[]): Affaire<T>[] {
  return tous
    .filter((j) => j.score >= SCORE_MINIMUM)
    .flatMap((j) => {
      const reference = valeurDeReference(j, tous);
      const part = reference ? j.valeur_marchande / reference : 1;
      return reference && part <= PART_MAXIMUM ? [{ ...j, reference, part }] : [];
    })
    .sort((a, b) => b.reference - b.valeur_marchande - (a.reference - a.valeur_marchande));
}
