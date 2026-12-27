import type { NextRequest } from "next/server";
import { pagesCarrousel } from "@/components/studio/Pages";
import { peutVoirSuivi } from "@/lib/acces-suivi";
import { getDossier, sujetsPossibles } from "@/lib/queries/dossier";
import { lireSujet } from "@/lib/vedette";

/** Pages du carrousel demandé par une URL du studio. Null : pas d'accès, joueur
 *  inconnu ou fonction impossible à montrer avec lui. */
export async function lireDemande(req: NextRequest) {
  if (!(await peutVoirSuivi())) return null;
  const p = req.nextUrl.searchParams;
  const id = Number(p.get("joueur"));
  const sujet = lireSujet(p.get("sujet"));
  if (!Number.isSafeInteger(id) || id <= 0 || !sujet) return null;
  const dossier = await getDossier(id);
  if (!dossier) return null;
  const possibles = sujetsPossibles(dossier);
  return possibles.includes(sujet) ? { nom: dossier.nom, pages: pagesCarrousel(dossier, sujet, possibles) } : null;
}

// Jamais gardé par un cache partagé : le studio est privé.
export const CACHE_PRIVE = "private, max-age=600";
