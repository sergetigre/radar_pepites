import type { Metadata } from "next";
import { getParam } from "@/lib/filters";
import { getLocale } from "@/lib/i18n/getLocale";
import { getNomJoueur } from "@/lib/queries/joueurs";

/** Adresse de l'image d'une fiche, pour la télécharger ou l'aperçu d'un lien. */
export const imageFiche = (id: number, saison: string | undefined, locale: string) =>
  `/api/fiche-image?joueur_id=${id}${saison ? `&saison=${saison}` : ""}&lang=${locale}`;

/** Titre d'onglet et aperçu d'une fiche envoyée par message ou sur un réseau. */
export async function metaFiche(
  searchParams: Promise<Record<string, string | string[] | undefined>>
): Promise<Metadata> {
  const [sp, locale] = await Promise.all([searchParams, getLocale()]);
  const id = Number(sp.joueur_id);
  const nom = Number.isSafeInteger(id) && id > 0 ? await getNomJoueur(id) : null;
  if (!nom) return {};
  const demandee = getParam(sp, "saison") ?? "";
  const saison = /^\d{4}-\d{4}$/.test(demandee) ? demandee : undefined;
  const images = [{ url: imageFiche(id, saison, locale), width: 1200, height: 630, alt: nom }];
  return {
    title: `${nom}, RadarPépites`,
    openGraph: { title: nom, siteName: "RadarPépites", images },
    twitter: { card: "summary_large_image", title: nom, images },
  };
}
