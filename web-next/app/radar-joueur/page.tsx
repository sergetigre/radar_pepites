import { redirect } from "next/navigation";
import { RadarJoueurs } from "@/components/charts/RadarJoueurs";
import { EnteteFiche, lireVue } from "@/components/joueur/EnteteFiche";
import { PctBars } from "@/components/joueur/PctBars";
import { ProgressionView } from "@/components/joueur/ProgressionView";
import { SimilarPlayers } from "@/components/joueur/SimilarPlayers";
import { StrengthsWeaknesses } from "@/components/joueur/StrengthsWeaknesses";
import { TerrainSvg } from "@/components/joueur/TerrainSvg";
import { RADAR_AXES } from "@/lib/charts-config";
import { choisirSaison } from "@/lib/fiche";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getJoueurFiche, getProfilsSimilaires, getProgressionJoueur, getRangPoste } from "@/lib/queries/joueurs";
import { getNationalites } from "@/lib/queries/referentiels";

// Fiche d'un joueur de champ : profil, progression et profils similaires.
export default async function FicheJoueurPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale] = await Promise.all([searchParams, getLocale()]);
  const id = Number(sp.joueur_id);
  if (!Number.isSafeInteger(id) || id <= 0) redirect("/recherche");
  const t = getDictionary(locale);
  const vue = lireVue(sp.vue);

  const progression = await getProgressionJoueur(id);
  const saison = choisirSaison(progression, sp.saison);
  const row = saison ? await getJoueurFiche(id, saison) : null;
  if (!row || !saison) return <p className="wrap pt-10 text-lg">{t.radar.noDataSelection}</p>;
  if (row.poste_id === "GK") redirect(`/radar-gk?joueur_id=${id}&saison=${saison}`);

  const poste = row.poste_id || row.poste_principal || "CM";
  const [rangPoste, similaires, pays] = await Promise.all([
    getRangPoste(id, saison),
    vue === "similaires" ? getProfilsSimilaires(id, saison, poste, 8) : [],
    getNationalites(),
  ]);
  const M = t.metrics;
  const S = t.metricsShort;
  const axes = (RADAR_AXES[poste] ?? RADAR_AXES.CM).filter((a) => row[a as keyof typeof row] != null);
  const base = interpolate(t.fiche.percentileHint, {
    position: (t.postes.labels[poste as keyof typeof t.postes.labels] ?? poste).toLowerCase(),
    season: saison,
  });

  return (
    <>
      <EnteteFiche
        row={row}
        poste={poste}
        pays={pays.find((p) => p.nationalite_id === row.nationalite_principale)?.nom_fr ?? null}
        rangPoste={rangPoste}
        saisons={progression.map((p) => p.saison_id).reverse()}
        vue={vue}
        locale={locale}
        t={t}
      />
      <div className="wrap pt-8">
        {vue === "profil" && (
          <>
            <div className="grid lg:grid-cols-2 gap-x-14 gap-y-8 items-start">
              <div>
                <h2 className="titre mb-2">{t.fiche.profileTitle}</h2>
                <p className="text-text-muted">{base}</p>
                {axes.length >= 3 ? (
                  <RadarJoueurs axes={axes} labels={M} joueurs={[{ nom: row.nom_court || row.nom_complet, row }]} />
                ) : (
                  <p className="mt-4">{t.common.insufficientData}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-8 items-start">
                <TerrainSvg poste={poste} label={t.postes.labels[poste as keyof typeof t.postes.labels] ?? poste} />
                <div className="flex-1 basis-[260px] min-w-0">
                  <StrengthsWeaknesses row={row} />
                </div>
              </div>
            </div>
            <div className="border-t border-border mt-8 pt-7 grid md:grid-cols-3 gap-x-12 gap-y-8">
              <PctBars
                title={t.radar.offensive}
                metrics={{
                  [M.pct_goals_p90]: row.pct_goals_p90,
                  [M.pct_xg_p90]: row.pct_xg_p90,
                  [M.pct_assists_p90]: row.pct_assists_p90,
                  [M.pct_xag_p90]: row.pct_xag_p90,
                  [M.pct_shots_p90]: row.pct_shots_p90,
                }}
              />
              <PctBars
                title={t.radar.passing}
                metrics={{
                  [M.pct_key_passes_p90]: row.pct_key_passes_p90,
                  [M.pct_passes_pct]: row.pct_passes_pct,
                  [M.pct_dribbles_p90]: row.pct_dribbles_p90,
                }}
              />
              <PctBars
                title={t.radar.defense}
                metrics={{
                  [M.pct_tackles_p90]: row.pct_tackles_p90,
                  [M.pct_interceptions_p90]: row.pct_interceptions_p90,
                  [M.pct_degagements_p90]: row.pct_degagements_p90,
                  [M.pct_duels_aeriens_pct]: row.pct_duels_aeriens_pct,
                }}
              />
            </div>
          </>
        )}

        {vue === "progression" && (
          <ProgressionView
            key={id}
            data={progression}
            metrics={[
              { col: "score_pepite_corrige", label: "Score Pépite" },
              { col: "buts_p90", label: S.buts_p90 },
              { col: "xg_p90", label: S.xg_p90 },
              { col: "passes_dec_p90", label: S.passes_dec_p90 },
              { col: "key_passes_p90", label: S.key_passes_p90 },
              { col: "dribbles_p90", label: S.dribbles_p90 },
              { col: "tackles_p90", label: S.tackles_p90 },
            ]}
            tableCols={[
              { col: "saison_courte", label: t.progression.colSeason },
              { col: "minutes", label: t.progression.colMinutes },
              { col: "matchs_joues", label: t.progression.colMatches },
              { col: "buts_p90", label: S.buts_p90, highlight: true },
              { col: "xg_p90", label: S.xg_p90, highlight: true },
              { col: "passes_dec_p90", label: S.passes_dec_p90, highlight: true },
              { col: "xag_p90", label: "xAG/90", highlight: true },
              { col: "key_passes_p90", label: S.key_passes_p90, highlight: true },
              { col: "dribbles_p90", label: S.dribbles_p90, highlight: true },
              { col: "tackles_p90", label: S.tackles_p90, highlight: true },
              { col: "interceptions_p90", label: S.interceptions_p90, highlight: true },
              { col: "score_pepite_corrige", label: "Score", highlight: true },
            ]}
          />
        )}

        {vue === "similaires" && (
          <>
            <h2 className="titre mb-2">{t.radar.similarProfiles}</h2>
            <p className="text-text-muted mb-4">{t.fiche.similarHint}</p>
            <SimilarPlayers
              players={similaires.map((s) => ({ ...s, poste_id: poste }))}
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
