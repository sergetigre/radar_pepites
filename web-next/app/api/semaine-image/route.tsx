import type { NextRequest } from "next/server";
import { C, image, photo, Portrait } from "@/components/image/cadre";
import { formatNumber } from "@/lib/format";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/locales";
import { getLigues } from "@/lib/queries/referentiels";
import { periodeSemaine, semaineDemandee, type PepiteSemaine } from "@/lib/queries/semaine";

// Les cinq premières pépites de la page /semaine, avec les mêmes paramètres.
export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const locale = isLocale(sp.lang) ? sp.lang : DEFAULT_LOCALE;
  const t = getDictionary(locale);
  const ligues = await getLigues();
  const { ligue, lundi, pepites } = await semaineDemandee(sp, ligues.map((l) => l.ligue_id), 5);
  const [premier, ...suite] = pepites;
  if (!premier || !lundi) return new Response(null, { status: 404 });
  const portrait = await photo(premier.player_id_ss);
  const bilan = (j: PepiteSemaine) =>
    (j.poste_id === "GK" ? [[t.matchs.saves, j.arrets]] : [[t.fiche.goals, j.buts], [t.fiche.assists, j.passes_dec]])
      .filter(([, v]) => Number(v) > 0)
      .map(([nom, v]) => `${nom} ${v}`)
      .join(", ");
  const nomLigue = ligues.find((l) => l.ligue_id === ligue)?.nom_complet;

  return image(
    [periodeSemaine(lundi, locale), nomLigue].filter(Boolean).join(", "),
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "32px 56px 0", gap: 26 }}>
      <div style={{ fontSize: 66, fontWeight: 700, lineHeight: 1 }}>{t.pepites.title}</div>
      <div style={{ display: "flex", gap: 50 }}>
        <div style={{ display: "flex", flexDirection: "column", width: 400, gap: 14 }}>
          <div style={{ display: "flex", gap: 22, alignItems: "flex-end" }}>
            <Portrait photo={portrait} taille={210} />
            <div style={{ fontSize: 124, fontWeight: 700, lineHeight: 0.85, color: C.accent }}>{formatNumber(premier.note, 1, locale)}</div>
          </div>
          <div style={{ fontSize: premier.joueur.length > 20 ? 42 : 54, fontWeight: 700, lineHeight: 1 }}>{premier.joueur}</div>
          <div style={{ fontSize: 28, color: C.clair, lineHeight: 1.15 }}>{premier.equipe}</div>
          <div style={{ fontSize: 28 }}>{bilan(premier)}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 18 }}>
          {suite.map((j, i) => (
            <div key={j.joueur_id} style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <div style={{ width: 34, fontSize: 40, fontWeight: 700, color: C.clair }}>{String(i + 2)}</div>
              <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                <div style={{ fontSize: 38, fontWeight: 700, lineHeight: 1.05 }}>{j.joueur}</div>
                <div style={{ fontSize: 24, color: C.clair, lineHeight: 1.2 }}>{[j.equipe, bilan(j)].filter(Boolean).join(", ")}</div>
              </div>
              <div style={{ display: "flex", justifyContent: "center", width: 86, background: C.piste, borderRadius: 10, fontSize: 46, fontWeight: 700, lineHeight: 1.25 }}>
                {formatNumber(j.note, 1, locale)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
