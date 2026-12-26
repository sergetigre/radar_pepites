import Link from "next/link";
import { NuageRecherche } from "@/components/charts/NuageRecherche";
import { BoutonSuivre } from "@/components/liste/BoutonSuivre";
import { Note } from "@/components/matchs/Note";
import { TriRecherche } from "@/components/recherche/TriRecherche";
import { Glissement } from "@/components/ui/Glissement";
import { ListeAnimee } from "@/components/ui/ListeAnimee";
import { Onglets } from "@/components/ui/Onglets";
import { SafeImg } from "@/components/ui/SafeImg";
import { Score } from "@/components/ui/Score";
import { LegendeTeinte, ValeurTeintee } from "@/components/ui/ValeurTeintee";
import type { Critere } from "@/lib/criteres";
import { lienFiche } from "@/lib/fiche";
import { formatNumber, formatValeur, moisAnnee } from "@/lib/format";
import { flagImageUrl, ligueLogoInvert, ligueLogoUrl, teamLogoUrl } from "@/lib/media";
import type { ResultatRecherche } from "@/lib/queries/recherche";
import { lireRang } from "@/lib/rangs";
import { PAR_PAGE, STATS, type Recherche, type Stat } from "@/lib/recherche";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";

const STATS_PAR_DEFAUT: Stat[] = ["buts_p90", "key_passes_p90", "tackles_p90"];
const STATS_GARDIEN_PAR_DEFAUT: Stat[] = ["saves_p90", "goals_prevented"];

export function ResultatsRecherche({
  resultats,
  recherche,
  criteres,
  url,
  matchs,
  locale,
  t,
}: {
  resultats: ResultatRecherche[];
  recherche: Recherche;
  criteres: Critere[];
  url: string;
  matchs: boolean;
  locale: string;
  t: Dictionary;
}) {
  const tr = t.recherche;
  const total = resultats[0]?.total ?? 0;
  const pages = Math.ceil(total / PAR_PAGE);

  // Colonnes : les stats filtrées ou triées, sinon quelques repères.
  const choisies = STATS.filter((s) => recherche.stats[s] !== undefined || recherche.tri === s);
  const gardiens = recherche.postes.every((p) => p === "GK");
  const colonnes = choisies.length ? choisies : gardiens ? STATS_GARDIEN_PAR_DEFAUT : STATS_PAR_DEFAUT;

  const avecForme = recherche.formeMin !== null || recherche.tri === "forme";

  const lienAvec = (modif: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(url);
    p.delete("page");
    modif(p);
    return p.size ? `/recherche?${p}` : "/recherche";
  };
  const lienPage = (page: number) => lienAvec((p) => p.set("page", String(page)));
  const poste = (r: ResultatRecherche) =>
    t.postes.labels[r.poste_id as keyof typeof t.postes.labels] ?? r.poste_id;
  const dateValeur = (r: ResultatRecherche) =>
    r.valeur_maj
      ? interpolate(tr.valueDate, { date: new Date(r.valeur_maj).toLocaleDateString(locale, { timeZone: "UTC" }) })
      : undefined;

  const lignes = resultats.slice(0, PAR_PAGE);
  const ordre = lignes.map((r) => r.joueur_id).join();
  const graphique = recherche.vue === "graphique";

  return (
    <section aria-label={tr.resultsLabel} className="min-w-0">
      {criteres.length > 0 && (
        <ul className="flex flex-wrap gap-2 mb-4">
          {criteres.map((c) => (
            <li key={c.cles[0]}>
              <Link
                href={lienAvec((p) => c.cles.forEach((k) => p.delete(k)))}
                scroll={false}
                aria-label={interpolate(tr.remove, { name: c.texte })}
                className="critere hover:text-primary"
              >
                {c.texte} <span aria-hidden>×</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {total === 0 ? (
        <p className="text-lg">{tr.noResults}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <Onglets actif={recherche.vue} aria-label={tr.display} className="flex gap-2 relative">
              <Link href={lienAvec((p) => p.delete("vue"))} scroll={false} className="puce onglet" aria-current={!graphique || undefined}>
                {tr.table}
              </Link>
              <Link href={lienAvec((p) => p.set("vue", "graphique"))} scroll={false} className="puce onglet" aria-current={graphique || undefined}>
                {tr.chart}
              </Link>
            </Onglets>
            <TriRecherche url={url} tri={recherche.tri} matchs={matchs} />
          </div>

          {graphique ? (
            <NuageRecherche
              joueurs={resultats}
              saison={recherche.saison}
              gardiens={gardiens}
              minutesMin={recherche.minutesMin}
            />
          ) : (
            <>
              <LegendeTeinte t={t} />
              <Glissement position={recherche.page}>
                {/* Ordinateur : tableau */}
                <div className="hidden md:block relative overflow-x-auto">
                  <table className="tableau max-xl:[&_td]:px-1.5 max-xl:[&_th]:px-1.5">
                    <thead>
                      <tr>
                        <th scope="col">{tr.player}</th>
                        {[tr.age, tr.sortMinutes, ...(avecForme ? [tr.form] : []), ...colonnes.map((s) => tr.statLabels[s]), tr.marketValue, "Score"].map((c) => (
                          <th scope="col" key={c}>{c}</th>
                        ))}
                        <th scope="col"><span className="sr-only">{t.liste.title}</span></th>
                      </tr>
                    </thead>
                    <ListeAnimee comme="tbody" ordre={ordre}>
                      {lignes.map((r) => (
                        <tr key={r.joueur_id} data-id={r.joueur_id} className="hover:bg-overlay">
                          <td>
                            <Link href={lienFiche(r, recherche.saison)} className="font-bold text-[1.05rem] hover:underline">
                              <SafeImg src={flagImageUrl(r.nationalite_principale)} className="flag-icon" />
                              {r.joueur}
                            </Link>
                            {/* Sous le nom, et non en colonne : le tableau tient sans défilement. */}
                            <span className="block text-[0.92rem]">{poste(r)}</span>
                            <span className="flex flex-wrap items-center gap-x-3 text-[0.92rem] text-text-muted">
                              <span className="flex items-center gap-1.5">
                                <SafeImg src={teamLogoUrl(r.team_id_ss)} className="club-logo" />
                                {r.equipes}
                              </span>
                              <span className="flex items-center gap-1.5 whitespace-nowrap">
                                <SafeImg
                                  src={ligueLogoUrl(r.ligue_id)}
                                  className={`ligue-logo${ligueLogoInvert(r.ligue_id) ? " ligue-logo-invert" : ""}`}
                                />
                                {r.ligue}
                              </span>
                            </span>
                          </td>
                          <td className="tabular-nums">{r.age}</td>
                          <td className="tabular-nums whitespace-nowrap">{r.minutes.toLocaleString(locale)}</td>
                          {avecForme && <td><Note valeur={r.forme} locale={locale} /></td>}
                          {colonnes.map((s) => (
                            <td key={s} className="tabular-nums whitespace-nowrap">
                              <ValeurTeintee rang={lireRang(r, s)} t={t}>{formatNumber(r[s], 2, locale)}</ValeurTeintee>
                            </td>
                          ))}
                          <td className="tabular-nums whitespace-nowrap font-semibold" title={dateValeur(r)}>
                            {formatValeur(r.valeur_marchande, locale)}
                            {r.fin_contrat && (
                              <span className="block text-sm font-normal text-text-muted max-xl:whitespace-normal">{interpolate(tr.contractUntil, { date: moisAnnee(r.fin_contrat, locale) })}</span>
                            )}
                          </td>
                          <td><Score valeur={r.score} decimales={1} locale={locale} /></td>
                          <td className="!pl-0">
                            <BoutonSuivre compact joueur={{ id: r.joueur_id, nom: r.joueur, saison: recherche.saison, score: r.score, valeur: r.valeur_marchande }} />
                          </td>
                        </tr>
                      ))}
                    </ListeAnimee>
                  </table>
                </div>

                {/* Mobile : une carte par joueur, le tableau ne tiendrait pas */}
                <ListeAnimee comme="ul" ordre={ordre} className="md:hidden flex flex-col gap-2">
                  {lignes.map((r) => (
                    <li key={r.joueur_id} data-id={r.joueur_id}>
                      <Link href={lienFiche(r, recherche.saison)} className="block bg-card rounded-lg px-3.5 py-3">
                        <span className="flex items-start justify-between gap-3">
                          <span className="min-w-0">
                            <b className="block text-[1.05rem]">{r.joueur}</b>
                            <span className="block text-[0.95rem] text-text-muted">{r.equipes}</span>
                            <span className="block text-[0.95rem] text-text-muted">{poste(r)}, {r.age} {t.common.years}</span>
                          </span>
                          <span className="text-right shrink-0">
                            <Score valeur={r.score} />
                            <span className="block font-bold text-[0.95rem] mt-1">{formatValeur(r.valeur_marchande, locale)}</span>
                          </span>
                        </span>
                        <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-muted mt-2">
                          {avecForme && <span>{tr.form} <Note valeur={r.forme} locale={locale} /></span>}
                          {colonnes.map((s) => (
                            <span key={s}>
                              {tr.statLabels[s]}{" "}
                              <b className="text-text tabular-nums">
                                <ValeurTeintee rang={lireRang(r, s)} t={t}>{formatNumber(r[s], 2, locale)}</ValeurTeintee>
                              </b>
                            </span>
                          ))}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ListeAnimee>

              </Glissement>

              {pages > 1 && (
                <nav aria-label={tr.pages} className="flex items-center justify-between gap-4 mt-5">
                  {recherche.page > 1 ? (
                    <Link href={lienPage(recherche.page - 1)} className="btn btn-contour">{tr.prev}</Link>
                  ) : (
                    <span />
                  )}
                  <span className="text-text-muted">{interpolate(tr.page, { page: recherche.page, pages })}</span>
                  {recherche.page < pages ? (
                    <Link href={lienPage(recherche.page + 1)} className="btn btn-contour">{tr.next}</Link>
                  ) : (
                    <span />
                  )}
                </nav>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
