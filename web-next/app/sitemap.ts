import type { MetadataRoute } from "next";
import { query } from "@/lib/db";
import { SITE } from "@/lib/site";

// Lu dans la base à chaque demande : pas au moment de la compilation.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [joueurs, clubs] = await Promise.all([
    query`
      SELECT joueur_id, BOOL_OR(poste_id = 'GK') AS gardien FROM public.fact_saison
      WHERE est_u23 AND score_pepite_corrige IS NOT NULL
      GROUP BY joueur_id ORDER BY MAX(score_pepite_corrige) DESC LIMIT 5000
    `,
    query`SELECT DISTINCT equipe_id FROM public.fact_saison ORDER BY equipe_id`,
  ]);
  return [
    ...["", "/recherche", "/equipe", "/clubs", "/matchs", "/semaine", "/mon-score", "/bonnes-affaires", "/pays", "/comparaison-clubs", "/comparaison", "/methode"].map((p) => ({ url: SITE + p })),
    ...joueurs.map((j) => ({ url: `${SITE}/${j.gardien ? "radar-gk" : "radar-joueur"}?joueur_id=${j.joueur_id}` })),
    ...clubs.map((c) => ({ url: `${SITE}/club?id=${c.equipe_id}` })),
  ];
}
