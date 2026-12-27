import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Ces images servent aux aperçus de lien ; le reste de l'API non.
    rules: { userAgent: "*", allow: ["/", "/api/fiche-image", "/api/equipe-image", "/api/comparaison-image", "/api/semaine-image", "/api/vedette-image"], disallow: ["/api/", "/ma-liste"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
