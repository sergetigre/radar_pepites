import type { Metadata } from "next";
import { choisirSaison } from "@/lib/fiche";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { getGkFiche, getProgressionGk, type GkFiche } from "@/lib/queries/gardiens";
import { getJoueurFiche, getProgressionJoueur, type JoueurFiche } from "@/lib/queries/joueurs";

export type Params = Record<string, string | string[] | undefined>;
export type Fiche = JoueurFiche | GkFiche;
export const PLACES = ["a", "b", "c"] as const;

/** Joueur choisi à une place de la comparaison, sur la saison demandée. */
export async function chargerPlace(sp: Params, place: string, gk: boolean): Promise<{ row: Fiche; saisons: string[] } | null> {
  const id = Number(sp[`joueur_${place}`]);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const historique = await (gk ? getProgressionGk(id) : getProgressionJoueur(id));
  const saison = choisirSaison(historique, sp[`saison_${place}`]);
  const row = saison ? await (gk ? getGkFiche(id, saison) : getJoueurFiche(id, saison)) : null;
  return row && { row, saisons: historique.map((h) => h.saison_id).reverse() };
}

/** Adresse de l'image d'une comparaison, avec les mêmes paramètres que la page. */
export function imageComparaison(sp: Params, gk: boolean, locale: string): string {
  const p = new URLSearchParams({ lang: locale, ...(gk ? { gk: "1" } : {}) });
  for (const place of PLACES)
    for (const cle of [`joueur_${place}`, `saison_${place}`]) {
      const v = sp[cle];
      if (typeof v === "string") p.set(cle, v);
    }
  return `/api/comparaison-image?${p}`;
}

export async function metaComparaison(searchParams: Promise<Params>, gk: boolean): Promise<Metadata> {
  const [sp, locale] = await Promise.all([searchParams, getLocale()]);
  const tc = getDictionary(locale).comparison;
  const titre = gk ? tc.titleGk : tc.title;
  return {
    title: `${titre}, RadarPépites`,
    alternates: { canonical: gk ? "/comparaison-gk" : "/comparaison" },
    ...(sp.joueur_a && sp.joueur_b
      ? {
          openGraph: { title: titre, siteName: "RadarPépites", images: [{ url: imageComparaison(sp, gk, locale), width: 1200, height: 630 }] },
          twitter: { card: "summary_large_image" },
        }
      : {}),
  };
}
