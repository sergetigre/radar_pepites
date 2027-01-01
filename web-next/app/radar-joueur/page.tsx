import { redirect } from "next/navigation";
import { RadarJoueurs } from "@/components/charts/RadarJoueurs";
import { ProchainsMatchs } from "@/components/matchs/ProchainsMatchs";
import { DerniersMatchs } from "@/components/joueur/DerniersMatchs";
import { EnteteFiche, lireVue, VUES } from "@/components/joueur/EnteteFiche";
import { PctBars } from "@/components/joueur/PctBars";
import { FormeRecente } from "@/components/joueur/FormeRecente";
import { Modeles } from "@/components/joueur/Modeles";
import { ProgressionView } from "@/components/joueur/ProgressionView";
import { Remplacants } from "@/components/joueur/Remplacants";
import { ScoreExplique } from "@/components/joueur/ScoreExplique";
import { StatsAvancees } from "@/components/joueur/StatsAvancees";
import { StatsCles } from "@/components/joueur/StatsCles";
import { StrengthsWeaknesses } from "@/components/joueur/StrengthsWeaknesses";
import { TerrainSvg } from "@/components/joueur/TerrainSvg";
import { Glissement } from "@/components/ui/Glissement";
import { ALL_STATS_COMPARE, statsDuPoste } from "@/lib/charts-config";
import { metaFiche } from "@/lib/fiche-meta";
import { choisirSaison } from "@/lib/fiche";
import { DEFAULT_AGE_MAX } from "@/lib/filters";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getJoueurFiche, getProgressionJoueur, getRangPoste } from "@/lib/queries/joueurs";
import { getLigues, getNationalites } from "@/lib/queries/referentiels";
import { getProchainsMatchs } from "@/lib/queries/calendrier";
import { getMatchsJoueur } from "@/lib/queries/matchs";
import { getStatsAvancees } from "@/lib/queries/stats-avancees";
import { getReleves, getValeurs } from "@/lib/queries/historique";
import { trouverConfirmes, trouverRemplacants } from "@/lib/queries/remplacants";
import { lireCriteres } from "@/lib/remplacants";

export const generateMetadata = ({ searchParams }: PageProps<"/radar-joueur">) => metaFiche(searchParams, "/radar-joueur");

const AUCUN = { total: 0, joueurs: [] };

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
  const [rangPoste, ligues, pays] = await Promise.all([getRangPoste(id, saison), getLigues(), getNationalites()]);
  const cles = statsDuPoste(poste);
  const criteres = lireCriteres(sp, ligues.map((l) => l.ligue_id), DEFAULT_AGE_MAX);
  const remplacants = vue === "similaires" ? await trouverRemplacants(id, saison, poste, criteres) : AUCUN;
  const jeune = row.est_u23 && vue === "profil";
  const [modeles, releves, valeurs, derniers, prochains, avancees] = await Promise.all([
    jeune ? trouverConfirmes(id, saison, poste) : [],
    vue === "progression" ? getReleves(id, saison) : [],
    vue === "progression" ? getValeurs(id) : [],
    vue === "profil" ? getMatchsJoueur(id, saison) : [],
    vue === "profil" && saison === progression.at(-1)?.saison_id ? getProchainsMatchs([id], 3) : [],
    vue === "profil" ? getStatsAvancees(id, saison, poste) : [],
  ]);
  const M = t.metrics;
  const S = t.metricsShort;
  const axes = cles.filter((a) => row[a as keyof typeof row] != null);
  const secondaires = Object.values(ALL_STATS_COMPARE).flat().flatMap((col): [string, number][] => {
    const rang = row[col as keyof typeof row];
    return cles.includes(col) || typeof rang !== "number" ? [] : [[M[col as keyof typeof M], rang]];
  });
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
      <Glissement position={VUES.indexOf(vue)} className="wrap pt-8">
        {vue === "profil" && (
          <>
            <StatsCles row={row} stats={cles} locale={locale} t={t} />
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
                  <StrengthsWeaknesses row={row} poste={poste} />
                </div>
              </div>
            </div>
            {secondaires.length > 0 && (
              <div className="border-t border-border mt-8 pt-7">
                <PctBars title={t.fiche.otherStats} metrics={secondaires} />
              </div>
            )}
            <StatsAvancees lignes={avancees} locale={locale} t={t} />
            <DerniersMatchs matchs={derniers} gardien={false} locale={locale} t={t} />
            <ProchainsMatchs matchs={prochains} locale={locale} t={t} />
            <ScoreExplique row={row} poste={poste} locale={locale} t={t} />
            <Modeles joueurs={modeles} nom={row.nom_complet} poste={poste} saison={saison} locale={locale} t={t} />
          </>
        )}

        {vue === "progression" && (
          <FormeRecente releves={releves} valeurs={valeurs} gardien={false} locale={locale} t={t} />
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
          <Remplacants cible={row} poste={poste} resultat={remplacants} criteres={criteres} ligues={ligues} locale={locale} t={t} />
        )}
      </Glissement>
    </>
  );
}
