import type { NextRequest } from "next/server";
import { C, image, photo, Portrait } from "@/components/image/cadre";
import { statsDuPoste } from "@/lib/charts-config";
import { choisirSaison } from "@/lib/fiche";
import { formatNumber, formatValeur } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/locales";
import { colonneStat } from "@/lib/rangs";
import { getGkFiche, getProgressionGk } from "@/lib/queries/gardiens";
import { getJoueurFiche, getProgressionJoueur, getRangPoste } from "@/lib/queries/joueurs";

// Fiche d'un joueur en image, à télécharger ou à montrer en aperçu d'un lien.
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const id = Number(p.get("joueur_id"));
  if (!Number.isSafeInteger(id) || id <= 0) return new Response(null, { status: 404 });
  const langue = p.get("lang") ?? undefined;
  const locale = isLocale(langue) ? langue : DEFAULT_LOCALE;
  const t = getDictionary(locale);

  const saison = choisirSaison(await getProgressionJoueur(id), p.get("saison"));
  const joueur = saison ? await getJoueurFiche(id, saison) : null;
  const saisonGk = joueur && joueur.poste_id !== "GK" ? undefined : choisirSaison(await getProgressionGk(id), p.get("saison"));
  const row = joueur && joueur.poste_id !== "GK" ? joueur : saisonGk ? await getGkFiche(id, saisonGk) : null;
  if (!row) return new Response(null, { status: 404 });

  const poste = "poste_id" in row ? row.poste_id || row.poste_principal || "CM" : "GK";
  const nomPoste = t.postes.labels[poste as keyof typeof t.postes.labels] ?? poste;
  const [rang, portrait] = await Promise.all([getRangPoste(id, row.saison_id), photo(row.player_id_ss)]);

  // Ses cinq meilleures stats (au-dessus de la moyenne), parmi celles qui comptent à son poste.
  const valeurs = row as unknown as Record<string, unknown>;
  const stats = statsDuPoste(poste)
    .flatMap((pct) => {
      const r = valeurs[pct];
      const v = valeurs[colonneStat(pct) ?? ""];
      return typeof r === "number" && r >= 50 && typeof v === "number" ? [{ pct, rang: r, valeur: v }] : [];
    })
    .sort((a, b) => b.rang - a.rang)
    .slice(0, 5);
  const score = row.score_pepite_corrige;
  const infos = [row.valeur_marchande === null ? null : formatValeur(row.valeur_marchande, locale), interpolate(t.club.minutes, { n: row.minutes.toLocaleString(locale) })];

  return image(
    `${row.ligue}, ${t.common.season.toLowerCase()} ${row.saison_id}`,
      <div style={{ display: "flex", flex: 1, padding: "44px 56px 0", gap: 44 }}>
        <div style={{ display: "flex", flexDirection: "column", width: 230, gap: 22 }}>
          <Portrait photo={portrait} taille={230} />
          {score !== null && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", background: C.accent, color: C.bandeau, borderRadius: 16, padding: "10px 0 16px" }}>
              <div style={{ fontSize: 150, fontWeight: 700, lineHeight: 0.95 }}>{String(Math.round(score))}</div>
              <div style={{ fontSize: 30, fontWeight: 700 }}>Score Pépite</div>
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontSize: row.nom_complet.length > 22 ? 62 : 84, fontWeight: 700, lineHeight: 1 }}>{row.nom_complet}</div>
          <div style={{ fontSize: 34, color: C.clair, marginTop: 10 }}>{`${nomPoste}, ${row.age} ${t.common.years}, ${row.equipe}`}</div>
          <div style={{ fontSize: 34, color: C.clair }}>{infos.filter(Boolean).join(", ")}</div>
          {rang !== null && (
            <div style={{ fontSize: 34, fontWeight: 700, color: C.accent }}>
              {interpolate(t.fiche.rankPosition, { n: rang, position: nomPoste.toLowerCase() })}
            </div>
          )}
          {stats.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 11, marginTop: 22 }}>
              {stats.map((s) => (
                <div key={s.pct} style={{ display: "flex", alignItems: "center", fontSize: 30 }}>
                  <div style={{ width: 270 }}>{t.metrics[s.pct as keyof typeof t.metrics]}</div>
                  <div style={{ width: 110, fontWeight: 700 }}>{formatNumber(s.valeur, s.pct.endsWith("_pct") ? 0 : 2, locale) + (s.pct.endsWith("_pct") ? " %" : "")}</div>
                  <div style={{ display: "flex", flex: 1, height: 14, borderRadius: 7, background: C.piste }}>
                    <div style={{ width: `${s.rang}%`, height: 14, borderRadius: 7, background: C.accent }} />
                  </div>
                  <div style={{ width: 70, display: "flex", justifyContent: "flex-end", fontWeight: 700 }}>{String(Math.round(s.rang))}</div>
                </div>
              ))}
              <div style={{ fontSize: 24, color: C.clair, display: "flex", justifyContent: "flex-end" }}>{t.fiche.bestAt}</div>
            </div>
          )}
        </div>
      </div>
  );
}
