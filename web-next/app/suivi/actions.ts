"use server";

import { redirect } from "next/navigation";
import { fermerSuivi, ouvrirSuivi } from "@/lib/acces-suivi";

/** Renvoie true quand le mot de passe est refusé. */
export async function entrer(_: boolean, donnees: FormData): Promise<boolean> {
  const saisi = donnees.get("motdepasse");
  if (typeof saisi === "string" && saisi.length <= 200 && (await ouvrirSuivi(saisi))) redirect("/suivi");
  // Ralentit les essais en série.
  await new Promise((r) => setTimeout(r, 1000));
  return true;
}

export async function sortir() {
  await fermerSuivi();
  redirect("/suivi");
}
