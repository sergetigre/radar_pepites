import { cookies } from "next/headers";
import Link from "next/link";
import { Accueil } from "@/components/decouvrir/Accueil";
import { EnProgression, ListeJoueurs } from "@/components/decouvrir/Listes";
import { FiltresDecouvrir } from "@/components/decouvrir/FiltresDecouvrir";
import { MeilleursParCategorie, type LigneCategorie } from "@/components/decouvrir/MeilleursParCategorie";
import { Remplacants, Terrain } from "@/components/decouvrir/Terrain";
import { ChampPhrase } from "@/components/recherche/ChampPhrase";
import { ALL_POSTES } from "@/lib/constants/postes";
import { getParam, parseFilters, parseList } from "@/lib/filters";
import { formatNumber, formatValeur } from "@/lib/format";
import { lienFiche } from "@/lib/fiche";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { composerOnze, pepitesSousCotees } from "@/lib/onze";
import { getTopGkScore } from "@/lib/queries/gardiens";
import { getClassement, getEnProgression, type ClassementRow } from "@/lib/queries/joueurs";
import { rechercherJoueurs } from "@/lib/queries/recherche";
import { matchsCollectes } from "@/lib/queries/matchs";
import { getSemaine } from "@/lib/queries/historique";
import { getLigues, getNationalites, getSaisons } from "@/lib/queries/referentiels";
import { lireRecherche } from "@/lib/recherche";

const BUDGET = 10_000_000;

function top5(rows: ClassementRow[], col: "buts_p90" | "assists_p90" | "dribbles_p90" | "key_passes_p90" | "tackles_p90"): LigneCategorie[] {
  return rows
    .filter((r) => r[col] != null)
    .sort((a, b) => (b[col] as number) - (a[col] as number))
    .slice(0, 5)
    .map((r) => ({ ...r, valeur: r[col] as number }));
}

export default async function DecouvrirPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, ligues, saisons, pays, locale] = await Promise.all([
    searchParams,
    getLigues(),
    getSaisons(),
    getNationalites(),
    getLocale(),
  ]);
  const t = getDictionary(locale);
  const td = t.decouvrir;
  const ligueIds = ligues.map((l) => l.ligue_id);
  const lus = parseFilters(sp, ligueIds, saisons[0] ?? "");
  const saison = saisons.includes(lus.saison) ? lus.saison : (saisons[0] ?? "");
  const minMin = Number.isFinite(lus.minMin) ? Math.round(lus.minMin) : 450;
  const ageMax = Number.isFinite(lus.ageMax) ? Math.round(lus.ageMax) : 23;
  const natBrut = getParam(sp, "nat");
  const nationalites = natBrut === undefined ? null : parseList(natBrut, []);

  // Même sélection que cette page, pour passer à Recruter sans la perdre.
  const versRecherche = new URLSearchParams({
    saison,
    min_min: String(minMin),
    age_max: String(ageMax),
    valeur_max: String(BUDGET),
  });
  if (getParam(sp, "ligues")) versRecherche.set("ligues", lus.ligues.join(","));
  if (natBrut) versRecherche.set("nat", natBrut);

  const [tous, gardiens, arrets, abordables, progres, semaine, avecMatchs, defenseurs] = await Promise.all([
    getClassement(saison, lus.ligues, ALL_POSTES, ageMax, minMin),
    getTopGkScore(saison, lus.ligues, minMin, ageMax, 3, nationalites),
    getTopGkScore(saison, lus.ligues, minMin, ageMax, 5, nationalites, "saves_p90"),
    rechercherJoueurs(lireRecherche(versRecherche, ligueIds, saisons), 6),
    getEnProgression(saison, lus.ligues, nationalites, ageMax, minMin),
    getSemaine(saison, lus.ligues, ageMax),
    matchsCollectes(),
    rechercherJoueurs(lireRecherche(new URLSearchParams([...[...versRecherche].filter(([c]) => c !== "valeur_max"), ["postes", "CB,LB,RB,DF"], ["tri", "duels_sol_pct"]]), ligueIds, saisons), 5),
  ]);
  const classement = nationalites
    ? tous.filter((r) => nationalites.includes(r.nationalite_principale ?? ""))
    : tous;

  const places = composerOnze(classement, gardiens);
  const onzeVide = places.every((p) => p.joueurs.length === 0);
  const sousCotees = pepitesSousCotees(classement);
  const parLigue = ligues.flatMap((l) => classement.find((r) => r.ligue_id === l.ligue_id) ?? []);
  const total = abordables[0]?.total ?? 0;

  const vedette = classement[0];
  const premiereVisite = (await cookies()).get("accueil") === undefined;
  const exemples = [
    { titre: t.accueil.searchTitle, texte: t.phrase.example, href: `/recherche?phrase=${encodeURIComponent(t.phrase.example)}` },
    ...(vedette
      ? [{ titre: interpolate(t.accueil.replaceTitle, { name: vedette.joueur }), texte: t.accueil.replaceText, href: `${lienFiche(vedette, saison)}&vue=similaires` }]
      : []),
    { titre: t.accueil.teamTitle, texte: t.accueil.teamText, href: "/equipe?budget=100" },
  ];

  return (
    <>
      {premiereVisite && <Accueil exemples={exemples} />}
      <section className="hero">
        <div className="wrap py-7 md:py-10 flex flex-col gap-7">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-7 lg:gap-11 items-center">
            <div className="flex flex-col gap-5">
              <h1 className="font-display font-bold text-[2.8rem] md:text-[4rem] leading-[0.98] text-balance">{td.title}</h1>
              <p className="text-lg text-hero-muted">{interpolate(td.subtitle, { n: lus.ligues.length })}</p>
              <FiltresDecouvrir
                valeurs={{
                  saison,
                  ligues: lus.ligues.length === ligueIds.length ? "" : lus.ligues.join(","),
                  nat: natBrut ?? "",
                  min_min: String(minMin),
                  age_max: String(ageMax),
                }}
                saisons={saisons}
                ligues={ligues}
                nationalites={pays}
              />
              <ChampPhrase etroit t={t} />
              <div className="flex flex-wrap gap-2.5">
                <Link href="/recherche" className="btn btn-accent">{td.startSearch}</Link>
                {avecMatchs && <Link href="/semaine" className="btn btn-hero">{t.pepites.link}</Link>}
                {avecMatchs && <Link href="/matchs" className="btn btn-hero">{t.matchs.link}</Link>}
                <Link href="/mon-score" className="btn btn-hero">{t.perso.link}</Link>
                <Link href="/equipe" className="btn btn-hero">{t.equipe.link}</Link>
                <Link href="/bonnes-affaires" className="btn btn-hero">{t.affaires.link}</Link>
                <Link href="/clubs" className="btn btn-hero">{t.clubs.link}</Link>
                <Link href="/pays" className="btn btn-hero">{t.pays.link}</Link>
              </div>
            </div>
            {onzeVide ? <p className="text-lg">{t.common.noData}</p> : <Terrain places={places} saison={saison} t={t} />}
          </div>
          <Remplacants places={places} saison={saison} t={t} />
        </div>
      </section>

      {!onzeVide && (
        <div className="wrap pt-9 grid lg:grid-cols-2 gap-x-14 gap-y-10">
          {([["up", semaine.hausses], ["down", semaine.baisses]] as const).map(([cle, joueurs]) => joueurs.length > 0 && (
            <section key={cle}>
              <h2 className="titre mb-2">{t.semaine[cle]}</h2>
              <p className="text-text-muted mb-3">
                {interpolate(t.semaine.since, {
                  date: new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${joueurs[0].depuis}T00:00:00Z`)),
                })}
              </p>
              <ListeJoueurs
                saison={saison}
                lignes={joueurs.map((j) => ({
                  ...j,
                  sousTitre: j.equipe,
                  detail: `${j.ecart > 0 ? "+" : "−"}${formatNumber(Math.abs(j.ecart), 1, locale)}`,
                }))}
              />
            </section>
          ))}
          <section>
            <h2 className="titre mb-2">{interpolate(td.budgetTitle, { value: formatValeur(BUDGET, locale) })}</h2>
            <p className="text-text-muted mb-3">{interpolate(td.budgetHint, { n: minMin })}</p>
            {abordables.length === 0 && <p className="text-text-muted">{t.common.noData}</p>}
            <ListeJoueurs
              saison={saison}
              lignes={abordables.map((r) => ({
                ...r,
                sousTitre: r.equipes,
                detail: formatValeur(r.valeur_marchande, locale),
              }))}
            />
            {total > abordables.length && (
              <Link href={`/recherche?${versRecherche}`} className="inline-block font-bold text-primary underline py-3">
                {interpolate(td.seeAll, { n: total.toLocaleString(locale) })}
              </Link>
            )}
          </section>
          <section>
            <h2 className="titre mb-2">{td.risingTitle}</h2>
            <p className="text-text-muted mb-3">{interpolate(td.risingHint, { n: minMin })}</p>
            <EnProgression joueurs={progres} saison={saison} t={t} />
          </section>
          <MeilleursParCategorie
            saison={saison}
            categories={[
              { cle: "scorers", stat: "buts_p90", lignes: top5(classement, "buts_p90") },
              { cle: "playmakers", stat: "passes_dec_p90", lignes: top5(classement, "assists_p90") },
              { cle: "dribblers", stat: "dribbles_p90", lignes: top5(classement, "dribbles_p90") },
              { cle: "creators", stat: "key_passes_p90", lignes: top5(classement, "key_passes_p90") },
              {
                cle: "defenders",
                stat: "duels_sol_pct",
                lignes: defenseurs.flatMap((d) => (d.duels_sol_pct == null ? [] : { ...d, equipe: d.equipes, valeur: d.duels_sol_pct })),
              },
              {
                cle: "goalkeepers",
                stat: "saves_p90",
                lignes: arrets.flatMap((g) =>
                  g.saves_p90 == null ? [] : { ...g, poste_id: "GK", valeur: g.saves_p90 }
                ),
              },
            ]}
          />
          <section>
            <h2 className="titre mb-2">{td.hiddenTitle}</h2>
            <p className="text-text-muted mb-3">{td.hiddenHint}</p>
            {sousCotees.length === 0 && <p className="text-text-muted">{t.common.noData}</p>}
            <ListeJoueurs
              saison={saison}
              lignes={sousCotees.map((r) => ({
                ...r,
                sousTitre: r.equipe,
                detail: `${r.minutes.toLocaleString(locale)} min`,
                score: r.score_corrige,
              }))}
            />
          </section>
          <section className="lg:col-span-2">
            <h2 className="titre mb-3">{td.byLeagueTitle}</h2>
            <ListeJoueurs
              grille
              saison={saison}
              lignes={parLigue.map((r) => ({ ...r, sousTitre: r.ligue, score: r.score_corrige }))}
            />
          </section>
        </div>
      )}
    </>
  );
}
