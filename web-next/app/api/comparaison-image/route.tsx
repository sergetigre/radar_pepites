import type { NextRequest } from "next/server";
import { C, image, photo, Portrait } from "@/components/image/cadre";
import { ALL_STATS_COMPARE, statsDuPoste } from "@/lib/charts-config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/locales";
import { chargerPlace, PLACES } from "@/lib/queries/comparaison";

const COULEURS = [C.accent, C.autre, C.tiers];

// Deux ou trois joueurs face à face, avec les paramètres de /comparaison.
export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const gk = sp.gk === "1";
  const locale = isLocale(sp.lang) ? sp.lang : DEFAULT_LOCALE;
  const t = getDictionary(locale);
  const joueurs = (await Promise.all(PLACES.map((p) => chargerPlace(sp, p, gk)))).flatMap((c) => (c ? [c.row] : []));
  if (joueurs.length < 2) return new Response(null, { status: 404 });
  const photos = await Promise.all(joueurs.map((j) => photo(j.player_id_ss)));

  // Les stats du poste du premier joueur, connues chez tous.
  const premier = joueurs[0];
  const poste = gk ? "GK" : "poste_id" in premier ? premier.poste_id : "CM";
  const rang = (j: object, stat: string) => (j as Record<string, unknown>)[stat];
  const stats = [...new Set([...statsDuPoste(poste), ...(gk ? [] : Object.values(ALL_STATS_COMPARE).flat())])]
    .filter((s) => joueurs.every((j) => typeof rang(j, s) === "number"))
    .slice(0, joueurs.length === 2 ? 6 : 4);

  return image(
    t.fiche.bestAt,
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "34px 56px 0", gap: 24 }}>
      <div style={{ display: "flex", gap: 30 }}>
        {joueurs.map((j, i) => (
          <div key={i} style={{ display: "flex", flex: 1, gap: 18, alignItems: "center" }}>
            <Portrait photo={photos[i]} taille={118} />
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <div style={{ fontSize: joueurs.length === 2 ? 46 : 34, fontWeight: 700, lineHeight: 1, color: COULEURS[i] }}>{j.nom_complet}</div>
              <div style={{ fontSize: 25, color: C.clair }}>{`${j.equipe}, ${j.saison_courte}`}</div>
              <div style={{ fontSize: 32, fontWeight: 700 }}>{`Score ${j.score_pepite_corrige === null ? "–" : Math.round(j.score_pepite_corrige)}`}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: joueurs.length === 2 ? 14 : 12 }}>
        {stats.map((s) => (
          <div key={s} style={{ display: "flex", alignItems: "center" }}>
            <div style={{ width: 250, fontSize: 30 }}>{t.metrics[s as keyof typeof t.metrics]}</div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 4 }}>
              {joueurs.map((j, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, height: 20 }}>
                  <div style={{ display: "flex", flex: 1, height: 13, borderRadius: 7, background: C.piste }}>
                    <div style={{ width: `${rang(j, s)}%`, height: 13, borderRadius: 7, background: COULEURS[i] }} />
                  </div>
                  <div style={{ width: 46, display: "flex", justifyContent: "flex-end", fontSize: 24, fontWeight: 700 }}>{String(Math.round(rang(j, s) as number))}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
