import { lienFiche } from "@/lib/fiche";

// Une publication LinkedIn : un joueur, et UNE fonction de l'appli à montrer.
export const SUJETS = ["profil", "forme", "remplacants", "ressemble", "affaire", "recherche", "match"] as const;
export type Sujet = (typeof SUJETS)[number];
export const lireSujet = (v: unknown): Sujet | null => SUJETS.find((s) => s === v) ?? null;

/** Page de l'appli qui montre cette fonction sur ce joueur. */
export function lienSujet(sujet: Sujet, j: { id: number; poste: string; phrase: string }): string {
  const fiche = lienFiche({ joueur_id: j.id, poste_id: j.poste });
  if (sujet === "remplacants") return `${fiche}&vue=similaires`;
  if (sujet === "affaire") return "/bonnes-affaires";
  if (sujet === "recherche") return `/recherche?${new URLSearchParams({ phrase: j.phrase })}`;
  return fiche;
}
