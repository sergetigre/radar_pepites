import type { NextRequest } from "next/server";
import { image } from "@/components/image/cadre";
import { CACHE_PRIVE, lireDemande } from "@/lib/studio-demande";

/** Une page du carrousel, en PNG. */
export async function GET(req: NextRequest) {
  const demande = await lireDemande(req);
  const page = demande?.pages.find((p) => p.cle === req.nextUrl.searchParams.get("page"));
  if (!page) return new Response(null, { status: 404 });
  return image(page.legende, page.contenu, { vertical: true, cache: CACHE_PRIVE });
}
