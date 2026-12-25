import { redirect } from "next/navigation";
import { RadarJoueurs } from "@/components/charts/RadarJoueurs";
import { EnteteFiche, lireVue } from "@/components/joueur/EnteteFiche";
import { PctBars } from "@/components/joueur/PctBars";
import { ProgressionView } from "@/components/joueur/ProgressionView";
import { SimilarPlayers } from "@/components/joueur/SimilarPlayers";
import { StrengthsWeaknesses } from "@/components/joueur/StrengthsWeaknesses";
import { RADAR_AXES } from "@/lib/charts-config";
import { choisirSaison } from "@/lib/fiche";
import { DEFAULT_AGE_MAX, DEFAULT_MIN_MIN } from "@/lib/filters";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getGkFiche, getProgressionGk, getTopGkScore } from "@/lib/queries/gardiens";
import { getRangPoste } from "@/lib/queries/joueurs";
import { getLigues, getNationalites } from "@/lib/queries/referentiels";

// Fiche d'un gardien : même présentation qu'un joueur de champ, autres stats.
export default async function FicheGardienPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale] = await Promise.all([searchParams, getLocale()]);
  const id = Number(sp.joueur_id);
  if (!Number.isSafeInteger(id) || id <= 0) redirect("/recherche?postes=GK");
  const t = getDictionary(locale);
  const vue = lireVue(sp.vue);

  const progression = await getProgressionGk(id);
  const saison = choisirSaison(progression, sp.saison);
  const row = saison ? await getGkFiche(id, saison) : null;
  if (!row || !saison) return <p className="wrap pt-10 text-lg">{t.radar.noDataSelection}</p>;

  const [rangPoste, ligues, pays] = await Promise.all([getRangPoste(id, saison), getLigues(), getNationalites()]);
  const autres =
    vue === "similaires"
      ? await getTopGkScore(saison, ligues.map((l) => l.ligue_id), DEFAULT_MIN_MIN, DEFAULT_AGE_MAX, 9, null)
      : [];
  const M = t.metrics;
  const S = t.metricsShort;
  const axes = RADAR_AXES.GK.filter((a) => row[a as keyof typeof row] != null);

  return (
    <>
      <EnteteFiche
        row={row}
        poste="GK"
        pays={pays.find((p) => p.nationalite_id === row.nationalite_principale)?.nom_fr ?? null}
        rangPoste={rangPoste}
        saisons={progression.map((p) => p.saison_id).reverse()}
        vue={vue}
        locale={locale}
        t={t}
      />
      <div className="wrap pt-8">
        {vue === "profil" && (
          <div className="grid lg:grid-cols-2 gap-x-14 gap-y-8 items-start">
            <div>
              <h2 className="titre mb-2">{t.fiche.profileTitle}</h2>
              <p className="text-text-muted mb-5">
                {interpolate(t.fiche.percentileHint, { position: t.postes.labels.GK.toLowerCase(), season: saison })}
              </p>
              <PctBars
                metrics={{
                  [M.pct_saves_p90]: row.pct_saves_p90,
                  [M.pct_goals_prevented]: row.pct_goals_prevented,
                  [M.pct_save_pct]: row.pct_save_pct,
                  [M.pct_clean_sheets_pct]: row.pct_clean_sheets_pct,
                  [M.pct_long_balls_pct]: row.pct_long_balls_pct,
                }}
              />
              {!row.has_fbref_data && <p className="text-text-muted mt-4">{t.radar.fbrefNotice}</p>}
              {/* Avec 3 axes ou moins, un radar n'apprend rien de plus que les barres */}
              {axes.length >= 4 && (
                <RadarJoueurs axes={axes} labels={M} joueurs={[{ nom: row.nom_court || row.nom_complet, row }]} />
              )}
            </div>
            <StrengthsWeaknesses row={row} />
          </div>
        )}

        {vue === "progression" && (
          <ProgressionView
            key={id}
            data={progression}
            metrics={[
              { col: "score_pepite_corrige", label: "Score Pépite" },
              { col: "saves_p90", label: S.saves_p90 },
              { col: "goals_prevented", label: S.goals_prevented },
            ]}
            tableCols={[
              { col: "saison_courte", label: t.progression.colSeason },
              { col: "minutes", label: t.progression.colMinutes },
              { col: "matchs_joues", label: t.progression.colMatches },
              { col: "saves_p90", label: S.saves_p90, highlight: true },
              { col: "goals_prevented", label: S.goals_prevented, highlight: true },
              { col: "save_pct", label: M.pct_save_pct, highlight: true },
              { col: "clean_sheets_pct", label: `${M.pct_clean_sheets_pct} %`, highlight: true },
              { col: "score_pepite_corrige", label: "Score", highlight: true },
            ]}
            fbrefNotice
          />
        )}

        {vue === "similaires" && (
          <>
            <h2 className="titre mb-2">{t.fiche.keepersTitle}</h2>
            <p className="text-text-muted mb-4">{interpolate(t.fiche.keepersHint, { season: saison })}</p>
            <SimilarPlayers
              players={autres
                .filter((g) => g.joueur_id !== id)
                .slice(0, 8)
                .map((g) => ({ ...g, poste_id: "GK", score: g.score_corrige }))}
              saison={saison}
              locale={locale}
              t={t}
            />
          </>
        )}
      </div>
    </>
  );
}
