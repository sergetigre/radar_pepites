import Form from "next/form";
import Link from "next/link";
import { ListeMatchs } from "@/components/matchs/ListeMatchs";
import { Note } from "@/components/matchs/Note";
import { SafeImg } from "@/components/ui/SafeImg";
import { lienFiche } from "@/lib/fiche";
import { titrePage } from "@/lib/fiche-meta";
import { DEFAULT_AGE_MAX, getParam } from "@/lib/filters";
import { formatNumber } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { teamLogoUrl } from "@/lib/media";
import { getForme, getMatchs, MINUTES_FORME, TRIS } from "@/lib/queries/matchs";
import { getLigues } from "@/lib/queries/referentiels";

export const generateMetadata = () => titrePage((t) => t.matchs.title, "/matchs");

const TOUS_AGES = 99;

// Les joueurs en forme sur leurs 5 derniers matchs, puis les résultats.
export default async function MatchsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale, ligues] = await Promise.all([searchParams, getLocale(), getLigues()]);
  const t = getDictionary(locale);
  const tm = t.matchs;
  const ligue = ligues.find((l) => l.ligue_id === getParam(sp, "ligue"))?.ligue_id ?? null;
  const tousAges = getParam(sp, "age") === "tous";
  const tri = TRIS.find((x) => x === getParam(sp, "tri")) ?? "decisif";
  const [forme, matchs] = await Promise.all([
    getForme(ligue, tousAges ? TOUS_AGES : DEFAULT_AGE_MAX, tri, 20),
    getMatchs({ ligue, limite: ligue ? 30 : 20 }),
  ]);

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div>
            <h1 className="titre-page">{tm.title}</h1>
            <p className="text-hero-muted text-lg mt-1.5 max-w-[60ch]">{tm.subtitle}</p>
          </div>
          <Form action="/matchs" className="flex flex-wrap gap-2.5">
            <select name="ligue" defaultValue={ligue ?? ""} aria-label={t.recherche.leagues} className="champ champ-hero !w-auto">
              <option value="">{t.decouvrir.allLeagues}</option>
              {ligues.map((l) => <option key={l.ligue_id} value={l.ligue_id}>{l.nom_complet}</option>)}
            </select>
            <select name="age" defaultValue={tousAges ? "tous" : ""} aria-label={t.remplacants.ageMax} className="champ champ-hero !w-auto">
              <option value="">{interpolate(tm.young, { n: DEFAULT_AGE_MAX })}</option>
              <option value="tous">{tm.allAges}</option>
            </select>
            <select name="tri" defaultValue={tri} aria-label={tm.sort} className="champ champ-hero !w-auto">
              <option value="decisif">{tm.sortDecisive}</option>
              <option value="note">{tm.sortRating}</option>
            </select>
            <button type="submit" className="btn btn-accent">{t.clubs.submit}</button>
          </Form>
        </div>
      </section>

      <div className="wrap pt-8">
        {matchs.length === 0 && <p className="text-lg">{tm.none}</p>}
        {forme.length > 0 && (
          <section className="mb-10">
            <h2 className="titre">{tm.formTitle}</h2>
            <p className="text-text-muted mb-3">{interpolate(tm.formHint, { n: MINUTES_FORME })}</p>
            <div className="relative overflow-x-auto">
              <table className="tableau tabular-nums">
                <thead>
                  <tr>
                    <th scope="col">{tm.player}</th>
                    <th scope="col">{t.fiche.goals}</th>
                    <th scope="col">{t.fiche.assists}</th>
                    <th scope="col">{tm.avgRating}</th>
                    <th scope="col">{t.progression.colMatches}</th>
                    <th scope="col">{t.progression.colMinutes}</th>
                    <th scope="col">xG</th>
                  </tr>
                </thead>
                <tbody>
                  {forme.map((j) => (
                    <tr key={j.joueur_id}>
                      <td className="min-w-[170px]">
                        <Link href={lienFiche(j, j.saison)} className="font-bold hover:underline">{j.joueur}</Link>
                        <span className="block text-[0.93rem] text-text-muted">
                          <SafeImg src={teamLogoUrl(j.team_id_ss)} className="club-logo" />
                          {j.equipe}, {t.postes.labels[j.poste_id as keyof typeof t.postes.labels] ?? j.poste_id}, {j.age} {t.common.years}
                        </span>
                      </td>
                      <td className={j.buts ? "font-bold" : "text-text-muted"}>{j.buts}</td>
                      <td className={j.passes_dec ? "font-bold" : "text-text-muted"}>{j.passes_dec}</td>
                      <td><Note valeur={j.note} locale={locale} /></td>
                      <td>{j.matchs}</td>
                      <td>{j.minutes}</td>
                      <td>{formatNumber(j.xg, 2, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {matchs.length > 0 && (
          <>
            <h2 className="titre mb-3">{tm.results}</h2>
            <ListeMatchs matchs={matchs} avecLigue={!ligue} locale={locale} t={t} />
          </>
        )}
      </div>
    </>
  );
}
