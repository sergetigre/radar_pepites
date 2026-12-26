import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Accès à /suivi, réservé au propriétaire du site. Le mot de passe est la
// variable d'environnement SUIVI_MOT_DE_PASSE (Vercel), jamais dans le code.
// Absent ou trop court, la page reste fermée : elle ne s'ouvre jamais à tous.
const COOKIE = "suivi";
export const LONGUEUR_MIN = 16; // rien ne limite les essais : il faut un mot de passe long
const UN_AN = 365 * 24 * 60 * 60;

function motDePasse(): string | null {
  const mdp = process.env.SUIVI_MOT_DE_PASSE?.trim() ?? "";
  return mdp.length >= LONGUEUR_MIN ? mdp : null;
}

// Le cookie ne contient pas le mot de passe, et ne vaut plus rien dès que
// celui-ci change.
const jeton = (mdp: string) => createHmac("sha256", mdp).update("acces-suivi").digest();

const egal = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

/** Ce qui empêche d'ouvrir la page, à corriger dans Vercel. */
export function reglageManquant(): "noPassword" | "shortPassword" | null {
  if (motDePasse() !== null) return null;
  return process.env.SUIVI_MOT_DE_PASSE?.trim() ? "shortPassword" : "noPassword";
}

export async function peutVoirSuivi(): Promise<boolean> {
  const mdp = motDePasse();
  const valeur = (await cookies()).get(COOKIE)?.value;
  return mdp !== null && valeur !== undefined && egal(Buffer.from(valeur, "hex"), jeton(mdp));
}

/** Vérifie le mot de passe saisi et s'en souvient un an sur cet appareil. */
export async function ouvrirSuivi(saisi: string): Promise<boolean> {
  const mdp = motDePasse();
  if (mdp === null || !egal(jeton(saisi.trim()), jeton(mdp))) return false;
  (await cookies()).set(COOKIE, jeton(mdp).toString("hex"), {
    httpOnly: true, secure: true, sameSite: "strict", path: "/suivi", maxAge: UN_AN,
  });
  return true;
}

export async function fermerSuivi() {
  (await cookies()).delete({ name: COOKIE, path: "/suivi" });
}
