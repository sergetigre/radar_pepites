import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ListeMatchs } from "@/components/matchs/ListeMatchs";
import { ProchainsMatchs } from "@/components/matchs/ProchainsMatchs";
import { BoutonSuivre } from "@/components/liste/BoutonSuivre";
import { BoutonPartager } from "@/components/partage/BoutonPartager";
import { ChoixSaison } from "@/components/ui/ChoixSaison";
import { SafeImg } from "@/components/ui/SafeImg";
import { Score } from "@/components/ui/Score";
import { bilanSecteurs, clubsComplets, partJeunes, SECTEURS } from "@/lib/club";
import { lienFiche } from "@/lib/fiche";
import { DEFAULT_AGE_MAX, getParam } from "@/lib/filters";
import { formatNumber, formatValeur } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { ligueLogoInvert, ligueLogoUrl, teamLogoUrl } from "@/lib/media";
import { getClub, getEffectifs } from "@/lib/queries/clubs";
import { getProchainsMatchsClub } from "@/lib/queries/calendrier";
import { getMatchs } from "@/lib/queries/matchs";

export async function generateMetadata({ searchParams }: PageProps<"/club">): Promise<Metadata> {
  const id = Number((await searchParams).id);
  const trouve = Number.isSafeInteger(id) && id > 0 ? await getClub(id) : null;
  return trouve ? { title: `${trouve.club.nom}, RadarPépites`, alternates: { canonical: `/club?id=${id}` } } : {};
}

// Un club : où il est fort, où il doit se renforcer, et ses jeunes.
export default async function ClubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale] = await Promise.all([searchParams, getLocale()]);
  const id = Number(getParam(sp, "id"));
  if (!Number.isSafeInteger(id) || id <= 0) redirect("/");
  const t = getDictionary(locale);
  const tc = t.club;
  const trouve = await getClub(id);
  if (!trouve) return <p className="wrap pt-10 text-lg">{tc.unknown}</p>;

  const { club, saisons } = trouve;
  const saison = saisons.find((s) => s === getParam(sp, "saison")) ?? saisons[0];
  const [effectifs, matchs, prochains] = await Promise.all([
    getEffectifs(id, saison),
    saison === saisons[0] ? getMatchs({ equipe: id, limite: 5 }) : [],
    saison === saisons[0] ? getProchainsMatchsClub(id, 3) : [],
  ]);
  const championnat = clubsComplets(id, effectifs);
  const secteurs = bilanSecteurs(id, championnat);
  const jeunes = championnat
    .filter((j) => j.equipe_id === id && j.age !== null && j.age <= DEFAULT_AGE_MAX)
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.minutes - a.minutes);
  const part = partJeunes(id, championnat, DEFAULT_AGE_MAX);
  const valeur = jeunes.reduce((s, j) => s + (j.valeur_marchande ?? 0), 0);
  const nomPoste = (p: string) => t.postes.labels[p as keyof typeof t.postes.labels] ?? p;

  const faits: [string, string][] = [
    [tc.youngCount, String(jeunes.length)],
    [tc.youngShare, `${formatNumber(part.part, 0, locale)} %`],
    [tc.youngRank, `${part.rang} / ${part.clubs}`],
    ...(valeur > 0 ? ([[tc.youngValue, formatValeur(valeur, locale)]] as [string, string][]) : []),
  ];

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <SafeImg src={teamLogoUrl(club.team_id_ss)} className="w-[72px] h-[72px] md:w-[96px] md:h-[96px] object-contain" />
            <div className="flex-1 basis-[260px] min-w-0">
              <h1 className="font-display font-bold leading-[0.95] text-[2.9rem] md:text-[4.2rem] break-words">{club.nom}</h1>
              <p className="mt-2 text-lg text-hero-muted">
                <SafeImg src={ligueLogoUrl(club.ligue_id)} className={`ligue-logo${ligueLogoInvert(club.ligue_id) ? " ligue-logo-invert" : ""}`} />
                {club.ligue}
              </p>
            </div>
            <BoutonPartager titre={club.nom} />
            <Link href={`/comparaison-clubs?a=${id}`} className="btn btn-hero">{t.duelClubs.link}</Link>
            <ChoixSaison param="saison" valeur={saison} saisons={saisons} nom={club.nom} />
          </div>
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-4">
            {faits.map(([l, v]) => (
              <div key={l}>
                <dt className="text-hero-muted text-[0.95rem]">{l}</dt>
                <dd className="font-display font-bold text-[1.75rem] leading-tight">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="wrap pt-8">
        <h2 className="titre">{tc.sectorsTitle}</h2>
        <p className="text-text-muted max-w-[75ch] mb-4">{tc.sectorsHint}</p>
        <ul className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {secteurs.map((s) => (
            <li key={s.secteur} className="bg-card border border-border rounded-lg p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-[1.45rem] leading-tight">{tc.sectors[s.secteur]}</h3>
                  <p className="text-text-muted">
                    {s.rang === null ? tc.noScore : interpolate(tc.rankOf, { n: s.rang, total: s.clubs })}
                  </p>
                </div>
                {s.avis && (
                  <span className={`font-bold whitespace-nowrap ${s.avis === "fort" ? "text-good" : "text-versus"}`}>
                    {s.avis === "fort" ? tc.strong : tc.weak}
                  </span>
                )}
              </div>
              {s.rang !== null && (
                <span aria-hidden className="block h-2 rounded-full bg-border overflow-hidden">
                  <span
                    className="barre block h-full rounded-full"
                    style={{
                      width: `${(100 * (s.clubs - s.rang + 1)) / s.clubs}%`,
                      background: s.avis === "fort" ? "var(--color-good)" : s.avis === "faible" ? "var(--color-versus)" : "var(--color-primary)",
                    }}
                  />
                </span>
              )}
              <ul className="flex flex-col gap-1.5">
                {s.joueurs.slice(0, 4).map((j) => (
                  <li key={j.joueur_id} className="flex items-baseline justify-between gap-3">
                    <Link href={lienFiche(j, saison)} className="font-semibold hover:underline">{j.joueur}</Link>
                    <span className="text-text-muted whitespace-nowrap">
                      {j.age} {t.common.years}
                      <b className="inline-block w-9 text-right text-text">{j.score === null ? "–" : formatNumber(j.score, 0, locale)}</b>
                    </span>
                  </li>
                ))}
              </ul>
              {s.avis === "faible" && (
                <Link href={`/recherche?postes=${SECTEURS[s.secteur].join()}&saison=${saison}`} className="font-bold text-primary underline mt-auto">
                  {tc.findReinforcement}
                </Link>
              )}
            </li>
          ))}
        </ul>

        {jeunes.length > 0 && (
          <>
            <h2 className="titre mt-10">{tc.youngTitle}</h2>
            <ul className="max-w-[1080px] mt-3">
              {jeunes.map((j) => (
                <li key={j.joueur_id} className="border-t border-border py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                  <div className="min-w-0 basis-[230px] flex-1">
                    <Link href={lienFiche(j, saison)} className="font-bold text-[1.1rem] hover:underline">{j.joueur}</Link>
                    <p className="text-text-muted">
                      {nomPoste(j.poste_id)}, {j.age} {t.common.years}, {interpolate(tc.minutes, { n: j.minutes.toLocaleString(locale) })}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <b className="whitespace-nowrap">{formatValeur(j.valeur_marchande, locale)}</b>
                    <span className="min-w-[52px] text-right"><Score valeur={j.score} locale={locale} /></span>
                    <BoutonSuivre compact joueur={{ id: j.joueur_id, nom: j.joueur, saison, score: j.score, valeur: j.valeur_marchande }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-text-muted mt-4 max-w-[75ch]">{tc.youngHint}</p>
          </>
        )}

        {matchs.length > 0 && (
          <>
            <h2 className="titre mt-10 mb-3">{t.matchs.last5}</h2>
            <ListeMatchs matchs={matchs} locale={locale} t={t} />
          </>
        )}
        <ProchainsMatchs matchs={prochains} locale={locale} t={t} />
      </div>
    </>
  );
}
