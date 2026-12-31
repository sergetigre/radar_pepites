import { redirect } from "next/navigation";
import { RadarJoueurs } from "@/components/charts/RadarJoueurs";
import { ProchainsMatchs } from "@/components/matchs/ProchainsMatchs";
import { DerniersMatchs } from "@/components/joueur/DerniersMatchs";
import { EnteteFiche, lireVue, VUES } from "@/components/joueur/EnteteFiche";
import { FormeRecente } from "@/components/joueur/FormeRecente";
import { Modeles } from "@/components/joueur/Modeles";
import { ProgressionView } from "@/components/joueur/ProgressionView";
import { Remplacants } from "@/components/joueur/Remplacants";
import { ScoreExplique } from "@/components/joueur/ScoreExplique";
import { StatsAvancees } from "@/components/joueur/StatsAvancees";
import { StatsCles } from "@/components/joueur/StatsCles";
import { StrengthsWeaknesses } from "@/components/joueur/StrengthsWeaknesses";
import { Glissement } from "@/components/ui/Glissement";
import { statsDuPoste } from "@/lib/charts-config";
import { metaFiche } from "@/lib/fiche-meta";
import { choisirSaison } from "@/lib/fiche";
import { DEFAULT_AGE_MAX } from "@/lib/filters";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getGkFiche, getProgressionGk } from "@/lib/queries/gardiens";
import { getRangPoste } from "@/lib/queries/joueurs";
import { getLigues, getNationalites } from "@/lib/queries/referentiels";
import { getProchainsMatchs } from "@/lib/queries/calendrier";
import { getMatchsJoueur } from "@/lib/queries/matchs";
import { getStatsAvancees } from "@/lib/queries/stats-avancees";
import { getReleves, getValeurs } from "@/lib/queries/historique";
import { trouverConfirmes, trouverRemplacants } from "@/lib/queries/remplacants";
import { lireCriteres } from "@/lib/remplacants";

export const generateMetadata = ({ searchParams }: PageProps<"/radar-gk">) => metaFiche(searchParams, "/radar-gk");

const AUCUN = { total: 0, joueurs: [] };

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
  const criteres = lireCriteres(sp, ligues.map((l) => l.ligue_id), DEFAULT_AGE_MAX);
  const remplacants = vue === "similaires" ? await trouverRemplacants(id, saison, "GK", criteres) : AUCUN;
  const jeune = row.est_u23 && vue === "profil";
  const [modeles, releves, valeurs, derniers, prochains, avancees] = await Promise.all([
    jeune ? trouverConfirmes(id, saison, "GK") : [],
    vue === "progression" ? getReleves(id, saison) : [],
    vue === "progression" ? getValeurs(id) : [],
    vue === "profil" ? getMatchsJoueur(id, saison) : [],
    vue === "profil" && saison === progression.at(-1)?.saison_id ? getProchainsMatchs([id], 3) : [],
    vue === "profil" ? getStatsAvancees(id, saison, "GK") : [],
  ]);
  const M = t.metrics;
  const S = t.metricsShort;
  const axes = statsDuPoste("GK").filter((a) => row[a as keyof typeof row] != null);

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
      <Glissement position={VUES.indexOf(vue)} className="wrap pt-8">
        {vue === "profil" && (
          <>
            <StatsCles row={row} stats={statsDuPoste("GK")} locale={locale} t={t} />
            <div className="grid lg:grid-cols-2 gap-x-14 gap-y-8 items-start">
              <div>
                <h2 className="titre mb-2">{t.fiche.profileTitle}</h2>
                <p className="text-text-muted mb-5">
                  {interpolate(t.fiche.percentileHint, { position: t.postes.labels.GK.toLowerCase(), season: saison })}
                </p>
                {axes.length === 0 && <p>{t.common.insufficientData}</p>}
                {!row.has_fbref_data && <p className="text-text-muted">{t.radar.fbrefNotice}</p>}
                {/* Avec 3 axes ou moins, un radar n'apprend rien de plus que les chiffres clés */}
                {axes.length >= 4 && (
                  <RadarJoueurs axes={axes} labels={M} joueurs={[{ nom: row.nom_court || row.nom_complet, row }]} />
                )}
              </div>
              <StrengthsWeaknesses row={row} poste="GK" />
            </div>
            <StatsAvancees lignes={avancees} locale={locale} t={t} />
            <DerniersMatchs matchs={derniers} gardien={true} locale={locale} t={t} />
            <ProchainsMatchs matchs={prochains} locale={locale} t={t} />
            <ScoreExplique row={row} poste="GK" locale={locale} t={t} />
            <Modeles joueurs={modeles} nom={row.nom_complet} poste="GK" saison={saison} locale={locale} t={t} />
          </>
        )}

        {vue === "progression" && (
          <FormeRecente releves={releves} valeurs={valeurs} gardien={true} locale={locale} t={t} />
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
          <Remplacants cible={row} poste="GK" resultat={remplacants} criteres={criteres} ligues={ligues} locale={locale} t={t} />
        )}
      </Glissement>
    </>
  );
}
