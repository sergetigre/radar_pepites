import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { query } from "@/lib/db";

// Cadre commun des images à partager (fiche, équipe, comparaison).
// Couleurs du thème clair de globals.css : une image n'a pas de variables CSS.
export const C = { fond: "#122558", bandeau: "#0a1536", clair: "#dbe3f7", accent: "#c9f04d", piste: "#2b4186", silhouette: "#647bb5", autre: "#f0935c", tiers: "#f2c14e" };

const police = (graisse: string) => readFile(join(process.cwd(), "assets", `BarlowCondensed-${graisse}.ttf`));

/** Photo prête à dessiner, ou null : le générateur ne lit que PNG et JPEG. */
export async function photo(id: number | null): Promise<string | null> {
  if (id === null) return null;
  const [ligne] = await query<{ data: Buffer }>`
    SELECT data FROM public.media_assets WHERE kind = 'player' AND entity_id = ${id}
  `;
  if (!ligne) return null;
  try {
    const { default: sharp } = await import("sharp");
    const png = await sharp(Buffer.from(ligne.data)).resize(300, 300, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null; // image illisible : la silhouette reste
  }
}

export function Portrait({ photo, taille }: { photo: string | null; taille: number }) {
  return (
    <div style={{ display: "flex", width: taille, height: taille, borderRadius: 16, overflow: "hidden", background: C.bandeau }}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- dessin serveur, pas du HTML
        <img src={photo} width={taille} height={taille} />
      ) : (
        <svg width={taille} height={taille} viewBox="0 0 104 104" fill={C.silhouette}>
          <circle cx="52" cy="40" r="22" />
          <path d="M10 104 C10 78 30 68 52 68 C74 68 94 78 94 104 Z" />
        </svg>
      )}
    </div>
  );
}

/** Image avec le pied de page commun. `legende` : en bas à droite. Par défaut,
 *  1200 × 630, format des aperçus de lien ; le format vertical est celui des
 *  publications LinkedIn. */
export async function image(
  legende: string,
  contenu: React.ReactElement,
  { vertical = false, cache = "public, s-maxage=3600, stale-while-revalidate=86400" } = {}
): Promise<ImageResponse> {
  const [gras, demi] = await Promise.all([police("Bold"), police("SemiBold")]);
  const k = vertical ? 1.4 : 1;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.fond, color: "#fff", fontFamily: "Barlow Condensed", fontWeight: 600 }}>
        {contenu}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: C.bandeau, padding: `${14 * k * k}px 56px`, fontSize: 30 * k }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 * k, fontWeight: 700 }}>
            <svg width={38 * k} height={38 * k} viewBox="0 0 30 30" fill="none" stroke={C.accent}>
              <circle cx="15" cy="15" r="13" strokeWidth="2" />
              <circle cx="15" cy="15" r="6.5" strokeWidth="1.5" />
              <path d="M15 15 L25 7" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            RadarPépites
          </div>
          <div style={{ color: C.clair, fontSize: vertical ? 36 : 30 }}>{legende}</div>
        </div>
      </div>
    ),
    {
      width: vertical ? 1080 : 1200,
      height: vertical ? 1350 : 630,
      headers: { "Cache-Control": cache },
      fonts: [
        { name: "Barlow Condensed", data: gras, weight: 700, style: "normal" },
        { name: "Barlow Condensed", data: demi, weight: 600, style: "normal" },
      ],
    }
  );
}
