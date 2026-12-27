import type { NextRequest } from "next/server";
import { C, image } from "@/components/image/cadre";
import { Empreinte } from "@/components/image/Empreinte";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/locales";
import { getDossier } from "@/lib/queries/dossier";
import { getVedettes } from "@/lib/queries/vedettes";

// Aperçu du lien d'un numéro, sans photo du joueur.
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const vedette = ((await getVedettes(200)) ?? []).find((v) => v.numero === Number(p.get("numero")));
  const d = vedette ? await getDossier(vedette.joueur_id) : null;
  if (!vedette || !d) return new Response(null, { status: 404 });
  const langue = p.get("lang") ?? undefined;
  const t = getDictionary(isLocale(langue) ? langue : DEFAULT_LOCALE);
  const poste = t.postes.labels[d.poste as keyof typeof t.postes.labels] ?? d.poste;

  return image(
    t.vedette.title,
    <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "space-between", padding: "0 56px" }}>
      <div style={{ display: "flex", flexDirection: "column", width: 600 }}>
        <div style={{ fontSize: d.nom.length > 18 ? 76 : 100, fontWeight: 700, lineHeight: 0.95 }}>{d.nom}</div>
        <div style={{ fontSize: 36, color: C.clair, marginTop: 18 }}>{`${poste}, ${d.age} ${t.common.years}, ${d.equipe}`}</div>
        {d.rang !== null && (
          <div style={{ fontSize: 36, fontWeight: 700, color: C.accent, marginTop: 6 }}>{interpolate(t.fiche.rankPosition, { n: d.rang, position: poste.toLowerCase() })}</div>
        )}
        <div style={{ fontSize: 44, fontWeight: 700, marginTop: 34 }}>{t.vedette[`${vedette.sujet}Title`]}</div>
      </div>
      <Empreinte familles={d.familles} taille={470} score={d.score === null ? "–" : String(Math.round(d.score))} legende="Score Pépite" />
    </div>
  );
}
