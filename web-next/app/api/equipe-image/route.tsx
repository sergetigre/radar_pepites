import type { NextRequest } from "next/server";
import { C, image } from "@/components/image/cadre";
import { formatNumber, formatValeur } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/locales";
import { nomMaillot, PLACES } from "@/lib/onze";
import { equipeDemandee } from "@/lib/queries/equipe";
import { getLigues, getSaisons } from "@/lib/queries/referentiels";

const [L, H] = [720, 500];

// L'équipe de la page /equipe en image, avec les mêmes paramètres.
export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const locale = isLocale(sp.lang) ? sp.lang : DEFAULT_LOCALE;
  const t = getDictionary(locale);
  const [ligues, saisons] = await Promise.all([getLigues(), getSaisons()]);
  const { equipe, saison, budget } = await equipeDemandee(sp, ligues.map((l) => l.ligue_id), saisons);
  if (!equipe) return new Response(null, { status: 404 });
  const valeur = equipe.reduce((s, j) => s + j.valeur_marchande, 0);
  const score = equipe.reduce((s, j) => s + j.score, 0) / equipe.length;

  return image(
    `${t.common.season} ${saison}`,
    <div style={{ display: "flex", flex: 1, padding: "28px 40px 0 56px", gap: 30, alignItems: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 26 }}>
        <div style={{ fontSize: 62, fontWeight: 700, lineHeight: 1 }}>{interpolate(t.equipe.title, { value: formatValeur(budget, locale) })}</div>
        {[
          [t.equipe.average, formatNumber(score, 0, locale)],
          [t.equipe.spent, formatValeur(valeur, locale)],
        ].map(([libelle, v]) => (
          <div key={libelle} style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 28, color: C.clair }}>{libelle}</div>
            <div style={{ fontSize: 56, fontWeight: 700, color: C.accent, lineHeight: 1 }}>{v}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", position: "relative", width: L, height: H, background: "#19377c", borderRadius: 12 }}>
        <svg width={L} height={H} viewBox="0 0 760 500" preserveAspectRatio="none" fill="none" stroke="#5f79c4" strokeWidth="2.5" style={{ position: "absolute", top: 0, left: 0 }}>
          <rect x="8" y="8" width="744" height="484" />
          <circle cx="380" cy="250" r="66" />
          <path d="M380 8 V492 M8 120 H122 V380 H8 M752 120 H638 V380 H752" />
        </svg>
        {PLACES.map((p, i) => (
          <div
            key={p.cle}
            style={{
              position: "absolute", width: 130, display: "flex", flexDirection: "column", alignItems: "center",
              left: ((3 + p.x * 0.94) / 100) * L - 65, top: ((12 + p.y * 0.76) / 100) * H - 42,
            }}
          >
            <div style={{ display: "flex", justifyContent: "center", width: 54, background: C.accent, color: C.bandeau, borderRadius: 8, fontSize: 36, fontWeight: 700, lineHeight: 1.15 }}>
              {String(Math.round(equipe[i].score))}
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.15 }}>{nomMaillot(equipe[i].joueur)}</div>
            <div style={{ fontSize: 20, color: C.clair, lineHeight: 1 }}>{formatValeur(equipe[i].valeur_marchande, locale)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
