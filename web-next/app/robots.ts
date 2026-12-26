import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // L'image d'une fiche sert aux aperçus de lien ; le reste de l'API non.
    rules: { userAgent: "*", allow: ["/", "/api/fiche-image"], disallow: ["/api/", "/ma-liste"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
