import Link from "next/link";
import { ChoixStats } from "@/components/comparer/ChoixStats";
import { TableauValeurs, type LigneValeur } from "@/components/comparer/TableauValeurs";
import { BoutonPartager } from "@/components/partage/BoutonPartager";
import { ChoixSaison } from "@/components/ui/ChoixSaison";
import { Icon } from "@/components/ui/Icon";
import { SearchCombobox } from "@/components/ui/SearchCombobox";
import { statsAComparer } from "@/lib/charts-config";
import { lienFiche } from "@/lib/fiche";
import { LegendeTeinte } from "@/components/ui/ValeurTeintee";
import { formatNumber, formatValeur } from "@/lib/format";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { chargerPlace, imageComparaison, PLACES, type Params } from "@/lib/queries/comparaison";

// Comparer deux ou trois joueurs (ou gardiens), chacun sur la saison voulue.
export async function Comparateur({ sp, gk }: { sp: Params; gk: boolean }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const tc = t.comparison;
  const charges = await Promise.all(PLACES.map((p) => chargerPlace(sp, p, gk)));
  const choisis = charges.flatMap((c, i) => (c ? [{ ...c, place: PLACES[i] }] : []));
  const prets = choisis.length >= 2;

  // Le nom seul suffit, sauf pour un même joueur sur deux saisons.
  const doublon = new Set(choisis.map((c) => c.row.joueur_id)).size < choisis.length;
  const memeSaison = new Set(choisis.map((c) => c.row.saison_id)).size === 1;
  const joueurs = choisis.map(({ row }) => ({
    nom: `${row.nom_court || row.nom_complet}${doublon || !memeSaison ? ` ${row.saison_courte}` : ""}`,
    row: row as unknown as Record<string, unknown>,
  }));

  const axes = statsAComparer(choisis.map(({ row }) => ("poste_id" in row && row.poste_id) || (gk ? "GK" : "CM")));
  let titre: string = gk ? tc.titleGk : tc.title;
  if (joueurs.length === 2) {
    const paires = axes
      .map((a) => joueurs.map((j) => j.row[a]))
      .filter((p): p is number[] => p.every((v) => typeof v === "number"))
      .map((p) => p.map(Math.round));
    const devant = [0, 1].map((i) => paires.filter((p) => p[i] > p[1 - i]).length);
    const i = devant[1] > devant[0] ? 1 : 0;
    if (paires.length >= 3)
      titre =
        devant[0] === devant[1]
          ? interpolate(tc.headlineTie, { n: paires.length })
          : interpolate(tc.headline, { name: joueurs[i].nom, n: devant[i], total: paires.length });
  }

  const M = t.metrics;
  const lignes: LigneValeur[] = [
    { label: "Score Pépite", col: "score_pepite_corrige" },
    ...(gk
      ? [
          { label: M.pct_saves_p90, col: "saves_p90" },
          { label: M.pct_goals_prevented, col: "goals_prevented" },
          { label: M.pct_save_pct, col: "save_pct" },
          { label: M.pct_clean_sheets_pct, col: "clean_sheets_pct" },
          { label: M.pct_long_balls_pct, col: "long_balls_pct" },
          { label: M.pct_ballons_captes_p90, col: "ballons_captes_p90" },
          { label: M.pct_sorties_p90, col: "sorties_p90" },
        ]
      : [
          { label: M.pct_goals_p90, col: "buts_p90" },
          { label: M.pct_xg_p90, col: "xg_p90" },
          { label: M.pct_assists_p90, col: "passes_dec_p90" },
          { label: M.pct_xag_p90, col: "xag_p90" },
          { label: M.pct_key_passes_p90, col: "key_passes_p90" },
          { label: M.pct_dribbles_p90, col: "dribbles_p90" },
          { label: M.pct_tackles_p90, col: "tackles_p90" },
          { label: M.pct_interceptions_p90, col: "interceptions_p90" },
          { label: M.pct_passes_pct, col: "passes_pct" },
          ...(["npgoals_p90", "npxg_p90", "passes_tiers_p90", "centres_p90", "recuperations_p90", "gagnes_haut_p90", "dribbles_subis_p90", "duels_sol_pct", "duels_aeriens_pct"] as const)
            .map((col) => ({ label: M[`pct_${col}`], col })),
        ]),
    { label: t.progression.colMinutes, col: "minutes", type: "neutre" },
    { label: t.progression.colMatches, col: "matchs_joues", type: "neutre" },
  ];

  const page = gk ? "/comparaison-gk" : "/comparaison";
  const sans = (place: string) => {
    const p = new URLSearchParams();
    for (const c of choisis)
      if (c.place !== place) {
        p.set(`joueur_${c.place}`, String(c.row.joueur_id));
        p.set(`saison_${c.place}`, c.row.saison_id);
      }
    return p.size ? `${page}?${p}` : page;
  };
  // La troisième place n'est proposée qu'une fois les deux premières prises.
  const places = PLACES.filter((_, i) => i < 2 || charges[2] || (charges[0] && charges[1]));

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="titre-page">{titre}</h1>
            <nav aria-label={tc.kind} className="flex gap-2">
              {[
                { href: "/comparaison", nom: t.recherche.fieldPlayers, actif: !gk },
                { href: "/comparaison-gk", nom: t.recherche.goalkeepers, actif: gk },
              ].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={l.actif ? "page" : undefined}
                  className={`min-h-[44px] px-4 flex items-center rounded-md font-semibold border ${
                    l.actif ? "bg-white text-hero border-white" : "border-hero-line hover:bg-header"
                  }`}
                >
                  {l.nom}
                </Link>
              ))}
            </nav>
          </div>
          <div className={`grid gap-x-8 gap-y-6 ${places.length === 3 ? "lg:grid-cols-3" : "md:grid-cols-2"}`}>
            {places.map((place) => {
              const c = charges[PLACES.indexOf(place)];
              if (!c)
                return (
                  <div key={place} className="self-center">
                    <p className="font-semibold mb-1.5">{place === "c" ? tc.addThird : gk ? tc.chooseGk : tc.choose}</p>
                    <SearchCombobox
                      kind={gk ? "gardiens" : "joueurs"}
                      placeholder={gk ? t.radar.searchPlaceholderGk : t.radar.searchPlaceholderPlayer}
                      idParam={`joueur_${place}`}
                      saisonParam={`saison_${place}`}
                    />
                  </div>
                );
              const { row, saisons } = c;
              const score = row.score_pepite_corrige ?? row.score_pepite;
              return (
                <div key={place} className="flex gap-4 items-center min-w-0">
                  <div className="bg-accent text-on-accent rounded-lg px-3 py-2 font-display font-bold text-[3.4rem] md:text-[4.2rem] leading-[0.95] shrink-0">
                    {score == null ? "—" : formatNumber(score, 0)}
                  </div>
                  <div className="min-w-0">
                    <Link
                      href={lienFiche({ joueur_id: row.joueur_id, poste_id: gk ? "GK" : null }, row.saison_id)}
                      className="font-display font-bold text-[2rem] md:text-[2.4rem] leading-none hover:underline break-words"
                    >
                      {row.nom_complet}
                    </Link>
                    <p className="text-hero-muted mt-1">
                      {row.equipe}, {row.age} {t.common.years}
                      {row.valeur_marchande != null && `, ${formatValeur(row.valeur_marchande, locale)}`}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <ChoixSaison param={`saison_${place}`} valeur={row.saison_id} saisons={saisons} nom={row.nom_complet} />
                      <Link href={sans(place)} className="min-h-[44px] px-3.5 flex items-center rounded-md border border-hero-line font-semibold hover:bg-header">
                        {place === "c" ? tc.removePlayer : tc.changePlayer}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {prets && (
            <div className="flex flex-wrap gap-2.5">
              <BoutonPartager titre={titre} />
              <a href={imageComparaison(sp, gk, locale)} download={`${joueurs.map((j) => j.nom).join(" - ")}.png`} className="btn btn-hero">
                <Icon name="download" size={20} />
                {t.fiche.downloadImage}
              </a>
            </div>
          )}
        </div>
      </section>

      <div className="wrap pt-7 flex flex-col gap-7">
        {!prets ? (
          <p className="text-lg">{gk ? tc.selectBothGk : tc.selectBoth}</p>
        ) : (
          <>
            <p className="text-text-muted">{tc.percentileHint}</p>
            <ChoixStats
              key={joueurs.map((j) => j.nom).join()}
              joueurs={joueurs}
              axes={axes}
              fixes={gk}
            />
            <LegendeTeinte t={t} />
            <TableauValeurs lignes={lignes} joueurs={joueurs} titre={tc.realValues} meilleur={tc.best} locale={locale} t={t} />
          </>
        )}
      </div>
    </>
  );
}
