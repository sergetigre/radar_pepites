import type { NextRequest } from "next/server";
import { image } from "@/components/image/cadre";
import { pdfDImages } from "@/lib/pdf";
import { CACHE_PRIVE, lireDemande } from "@/lib/studio-demande";

export const maxDuration = 60;

/** Le carrousel entier, en PDF. */
export async function GET(req: NextRequest) {
  const demande = await lireDemande(req);
  if (!demande) return new Response(null, { status: 404 });
  const { default: sharp } = await import("sharp");
  const pages = [];
  // L'une après l'autre : le dessin est du calcul, le paralléliser ne gagne rien.
  for (const p of demande.pages) {
    const png = Buffer.from(await (await image(p.legende, p.contenu, { vertical: true })).arrayBuffer());
    pages.push({ jpeg: await sharp(png).flatten().jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer(), largeur: 1080, hauteur: 1350 });
  }
  const nom = demande.nom.normalize("NFD").replace(/[^\w ]/g, "");
  return new Response(new Uint8Array(pdfDImages(pages)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="RadarPepites ${nom}.pdf"`, "Cache-Control": CACHE_PRIVE },
  });
}
