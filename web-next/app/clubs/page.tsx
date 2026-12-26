import Form from "next/form";
import Link from "next/link";
import { SafeImg } from "@/components/ui/SafeImg";
import { Score } from "@/components/ui/Score";
import { titrePage } from "@/lib/fiche-meta";
import { lienFiche } from "@/lib/fiche";
import { getParam } from "@/lib/filters";
import { formatNumber, formatValeur } from "@/lib/format";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { teamLogoUrl } from "@/lib/media";
import { getClubsJeunes } from "@/lib/queries/clubs";
import { getLigues, getSaisons } from "@/lib/queries/referentiels";

export const generateMetadata = () => titrePage((t) => t.clubs.title, "/clubs");

// Les 50 clubs qui donnent le plus de temps de jeu aux 23 ans et moins.
export default async function ClubsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale, ligues, saisons] = await Promise.all([searchParams, getLocale(), getLigues(), getSaisons()]);
  const t = getDictionary(locale);
  const tc = t.clubs;
  const saison = saisons.find((s) => s === getParam(sp, "saison")) ?? saisons[0] ?? "";
  const ligue = ligues.find((l) => l.ligue_id === getParam(sp, "ligue"))?.ligue_id ?? "";
  const clubs = await getClubsJeunes(saison, ligue);

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div>
            <h1 className="titre-page">{tc.title}</h1>
            <p className="text-hero-muted text-lg mt-1.5">{tc.subtitle}</p>
          </div>
          <Form action="/clubs" className="flex flex-wrap gap-2.5">
            <select name="ligue" defaultValue={ligue} aria-label={t.recherche.leagues} className="champ champ-hero !w-auto">
              <option value="">{t.decouvrir.allLeagues}</option>
              {ligues.map((l) => <option key={l.ligue_id} value={l.ligue_id}>{l.nom_complet}</option>)}
            </select>
            <select name="saison" defaultValue={saison} aria-label={t.common.season} className="champ champ-hero !w-auto">
              {saisons.map((s) => <option key={s} value={s}>{t.common.season} {s}</option>)}
            </select>
            <button type="submit" className="btn btn-accent">{tc.submit}</button>
          </Form>
        </div>
      </section>

      <div className="wrap pt-6">
        {clubs.length === 0 && <p className="text-lg">{t.common.noData}</p>}
        <ol>
          {clubs.map((c, i) => (
            <li
              key={c.equipe_id}
              className="border-t border-border py-3.5 grid grid-cols-[2rem_minmax(0,1fr)] lg:grid-cols-[2rem_minmax(0,1.2fr)_minmax(0,1.3fr)_minmax(0,1.4fr)_130px] gap-x-5 gap-y-2.5 items-center"
            >
              <span className="font-display font-bold text-[1.4rem] text-text-muted">{i + 1}</span>
              <div className="min-w-0">
                <SafeImg src={teamLogoUrl(c.team_id_ss)} className="club-logo" />
                <Link href={`/club?id=${c.equipe_id}&saison=${saison}`} className="font-bold text-[1.1rem] hover:underline">{c.club}</Link>
                <p className="text-text-muted">{c.ligue}</p>
              </div>
              <div className="col-start-2 lg:col-start-auto">
                <p className="flex justify-between gap-3 text-[0.95rem]">
                  <span className="text-text-muted">{tc.share}</span>
                  <b className="tabular-nums">{formatNumber(c.part, 0, locale)} %</b>
                </p>
                <span aria-hidden className="block h-2 rounded-full bg-track overflow-hidden mt-1">
                  <span className="barre block h-full rounded-full bg-primary" style={{ width: `${c.part}%` }} />
                </span>
              </div>
              <div className="col-start-2 lg:col-start-auto min-w-0 flex items-center justify-between gap-3">
                {c.meilleur_id !== null && c.meilleur !== null && (
                  <>
                    <p className="min-w-0">
                      <span className="block text-text-muted text-[0.95rem]">{tc.best}</span>
                      <Link href={lienFiche({ joueur_id: c.meilleur_id, poste_id: c.meilleur_poste }, saison)} className="font-semibold hover:underline">
                        {c.meilleur}
                      </Link>
                    </p>
                    <Score valeur={c.meilleur_score} locale={locale} />
                  </>
                )}
              </div>
              <p className="col-start-2 lg:col-start-auto lg:text-right">
                <span className="text-text-muted text-[0.95rem] lg:block">{tc.value} </span>
                <b>{formatValeur(c.valeur, locale)}</b>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
