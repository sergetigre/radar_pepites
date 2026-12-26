"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fermerSuivi, ouvrirSuivi, peutVoirSuivi } from "@/lib/acces-suivi";
import { annulerDemande, demander } from "@/lib/queries/suivi";
import { lireOperation } from "@/lib/suivi";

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

// Une action s'appelle aussi sans passer par la page : chacune revérifie l'accès.
export async function lancer(donnees: FormData) {
  const operation = lireOperation(donnees.get("operation"), donnees.get("suite") !== null);
  if (!(await peutVoirSuivi()) || !operation) return;
  await demander(operation);
  prevenirLePC();
}

export async function arreter() {
  if (!(await peutVoirSuivi())) return;
  await annulerDemande();
  prevenirLePC();
}

function prevenirLePC() {
  revalidatePath("/api/signal");
  revalidatePath("/suivi");
}
