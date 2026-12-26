import { getParam } from "@/lib/filters";
import { PIEDS } from "@/lib/recherche";

type Rangs = Record<string, unknown>;
type Params = Record<string, string | string[] | undefined>;

const rang = (r: Rangs, stat: string): number | null => (typeof r[stat] === "number" ? (r[stat] as number) : null);

/** Ressemblance de 0 à 100 sur les stats du poste : 100 moins l'écart de rang
 *  (écart quadratique moyen, pour qu'une grosse différence pèse davantage).
 *  Null s'il y a trop peu de stats en commun pour comparer. */
export function ressemblance(cible: Rangs, candidat: Rangs, stats: string[]): number | null {
  const ecarts = stats.flatMap((s) => {
    const [a, b] = [rang(cible, s), rang(candidat, s)];
    return a === null || b === null ? [] : [a - b];
  });
  if (ecarts.length < Math.min(3, stats.length)) return null;
  return 100 - Math.sqrt(ecarts.reduce((somme, e) => somme + e * e, 0) / ecarts.length);
}

/** Qualités partagées, et stats où le candidat fait nettement mieux. */
export function comparerProfils(cible: Rangs, candidat: Rangs, stats: string[]) {
  const communs: string[] = [];
  const mieux: string[] = [];
  for (const s of stats) {
    const [a, b] = [rang(cible, s), rang(candidat, s)];
    if (a === null || b === null) continue;
    if (b - a >= 15 && b >= 60) mieux.push(s);
    else if (a >= 60 && b >= 60) communs.push(s);
  }
  return { communs, mieux };
}

export type CriteresRemplacant = { budget: number | null; ageMax: number; ligue: string; pied: string };

export function lireCriteres(sp: Params, ligueIds: string[], ageLimite: number): CriteresRemplacant {
  const nombre = (cle: string, max: number) => {
    const brut = getParam(sp, cle)?.trim().replace(",", ".");
    const n = Number(brut);
    return brut && Number.isFinite(n) && n > 0 ? Math.min(n, max) : null;
  };
  const ligue = getParam(sp, "ligue") ?? "";
  return {
    budget: nombre("budget", 1000),
    ageMax: Math.floor(nombre("age_max", ageLimite) ?? ageLimite),
    ligue: ligueIds.includes(ligue) ? ligue : "",
    pied: PIEDS.find((p) => p === getParam(sp, "pied")) ?? "",
  };
}
