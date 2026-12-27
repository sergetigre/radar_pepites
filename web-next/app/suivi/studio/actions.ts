"use server";

import { redirect } from "next/navigation";
import { peutVoirSuivi } from "@/lib/acces-suivi";
import { getDossier, sujetsPossibles } from "@/lib/queries/dossier";
import { ajouterVedette, retirerVedette } from "@/lib/queries/vedettes";
import { lireSujet } from "@/lib/vedette";

// Une action s'appelle aussi sans passer par la page : chacune revérifie l'accès.
export async function publier(donnees: FormData) {
  if (!(await peutVoirSuivi())) return;
  const id = Number(donnees.get("joueur"));
  const sujet = lireSujet(donnees.get("sujet"));
  if (!Number.isSafeInteger(id) || id <= 0 || !sujet) return;
  const dossier = await getDossier(id);
  if (!dossier || !sujetsPossibles(dossier).includes(sujet)) return;
  await ajouterVedette(id, sujet);
  redirect(`/suivi/studio?joueur=${id}&sujet=${sujet}`);
}

export async function retirer(donnees: FormData) {
  if (!(await peutVoirSuivi())) return;
  const numero = Number(donnees.get("operation"));
  if (Number.isSafeInteger(numero) && numero > 0 && numero < 2 ** 31) await retirerVedette(numero);
  redirect("/suivi/studio");
}
