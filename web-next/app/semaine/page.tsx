import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { BoutonSuivre } from "@/components/liste/BoutonSuivre";
import { Note } from "@/components/matchs/Note";
import { BoutonPartager } from "@/components/partage/BoutonPartager";
import { Icon } from "@/components/ui/Icon";
import { SafeImg } from "@/components/ui/SafeImg";
import { titrePage } from "@/lib/fiche-meta";
import { lienFiche } from "@/lib/fiche";
import { formatNumber } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { playerPhotoUrl, teamLogoUrl } from "@/lib/media";
import { getLigues } from "@/lib/queries/referentiels";
import { MINUTES_SEMAINE, periodeSemaine, semaineDemandee, type PepiteSemaine } from "@/lib/queries/semaine";

const AFFICHES = 20;

export async function generateMetadata({ searchParams }: PageProps<"/semaine">): Promise<Metadata> {
  const [sp, locale, base] = await Promise.all([searchParams, getLocale(), titrePage((t) => t.pepites.title, "/semaine")]);
  const p = new URLSearchParams({ lang: locale });
  for (const cle of ["du", "ligue"]) if (typeof sp[cle] === "string") p.set(cle, sp[cle]);
  return {
    ...base,
    openGraph: { title: getDictionary(locale).pepites.title, siteName: "RadarPépites", images: [{ url: `/api/semaine-image?${p}`, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" },
  };
}

// Les jeunes les mieux notés d'une semaine de matchs.
export default async function SemainePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale, ligues] = await Promise.all([searchParams, getLocale(), getLigues()]);
  const t = getDictionary(locale);
  const tp = t.pepites;
  const { ligue, lundi, semaines, pepites } = await semaineDemandee(sp, ligues.map((l) => l.ligue_id), AFFICHES);
  const premier = pepites[0];
  const image = lundi && `/api/semaine-image?${new URLSearchParams({ du: lundi, ligue: ligue ?? "", lang: locale })}`;
  const nomPoste = (j: PepiteSemaine) => t.postes.labels[j.poste_id as keyof typeof t.postes.labels] ?? j.poste_id;
  const bilan = (j: PepiteSemaine): [string, number][] =>
    j.poste_id === "GK" ? [[t.matchs.saves, j.arrets]] : [[t.fiche.goals, j.buts], [t.fiche.assists, j.passes_dec]];

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 md:py-9 grid lg:grid-cols-2 gap-x-14 gap-y-7 items-center">
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="titre-page">{tp.title}</h1>
              {lundi && <p className="text-lg font-semibold mt-1.5">{periodeSemaine(lundi, locale)}</p>}
              <p className="text-hero-muted text-lg mt-1.5 max-w-[60ch]">{interpolate(tp.subtitle, { n: MINUTES_SEMAINE })}</p>
            </div>
            <Form action="/semaine" className="flex flex-wrap gap-2.5">
              {lundi && (
                <select key={lundi} name="du" defaultValue={lundi} aria-label={tp.week} className="champ champ-hero !w-auto">
                  {semaines.map((s) => <option key={s} value={s}>{periodeSemaine(s, locale)}</option>)}
                </select>
              )}
              <select name="ligue" defaultValue={ligue ?? ""} aria-label={t.recherche.leagues} className="champ champ-hero !w-auto">
                <option value="">{t.decouvrir.allLeagues}</option>
                {ligues.map((l) => <option key={l.ligue_id} value={l.ligue_id}>{l.nom_complet}</option>)}
              </select>
              <button type="submit" className="btn btn-accent">{t.clubs.submit}</button>
            </Form>
            {premier && image && (
              <div className="flex flex-wrap gap-2.5">
                <BoutonPartager titre={tp.title} />
                <a href={image} download={`pepites ${lundi}.png`} className="btn btn-hero">
                  <Icon name="download" size={20} />
                  {t.fiche.downloadImage}
                </a>
              </div>
            )}
          </div>
          {premier && (
            <Link href={lienFiche(premier, premier.saison)} className="group flex items-center gap-5 sm:gap-7">
              <span className="relative shrink-0 w-[120px] h-[120px] sm:w-[170px] sm:h-[170px] rounded-xl overflow-hidden bg-header">
                <SafeImg src={playerPhotoUrl(premier.player_id_ss)} className="w-full h-full object-cover" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-hero-muted">{tp.best}</span>
                <span className="block font-display font-bold text-[2.2rem] sm:text-[3rem] leading-[1] group-hover:underline">{premier.joueur}</span>
                <span className="block text-lg text-hero-muted mt-1">{premier.equipe}, {nomPoste(premier)}, {premier.age} {t.common.years}</span>
                <span className="flex flex-wrap items-baseline gap-x-5 mt-2 text-lg">
                  <b className="font-display text-[3rem] leading-none text-accent">{formatNumber(premier.note, 1, locale)}</b>
                  {bilan(premier).map(([nom, v]) => <span key={nom}>{nom} <b>{v}</b></span>)}
                </span>
              </span>
            </Link>
          )}
        </div>
      </section>

      <div className="wrap pt-8">
        {!premier && <p className="text-lg">{t.matchs.none}</p>}
        {premier && (
          <ol className="max-w-[1080px]">
            {pepites.map((j, i) => (
              <li key={j.joueur_id} className="border-t border-border py-3 flex items-center gap-x-4 sm:gap-x-5">
                <b className="w-6 shrink-0 text-right font-display text-[1.4rem] text-text-muted">{i + 1}</b>
                <div className="min-w-0 flex-1 md:grid md:grid-cols-2 md:gap-x-6 md:items-center">
                  <div>
                    <Link href={lienFiche(j, j.saison)} className="font-bold text-[1.1rem] hover:underline">{j.joueur}</Link>
                    <p className="text-text-muted">
                      <SafeImg src={teamLogoUrl(j.team_id_ss)} className="club-logo" /> {j.equipe}, {nomPoste(j)}, {j.age} {t.common.years}
                    </p>
                  </div>
                  <div>
                    <p>{bilan(j).filter(([, v]) => v > 0).map(([nom, v]) => <span key={nom} className="mr-4">{nom} <b>{v}</b></span>)}</p>
                    {j.matchs.map((m) => (
                      <Link key={m.id} href={`/match?id=${m.id}`} className="block text-text-muted hover:underline">
                        {interpolate(tp.against, { team: m.adversaire })}, {m.pour > m.contre ? t.matchs.won : m.pour < m.contre ? t.matchs.lost : t.matchs.drawn}{" "}
                        {m.domicile ? `${m.pour}-${m.contre}` : `${m.contre}-${m.pour}`}
                      </Link>
                    ))}
                  </div>
                </div>
                <span className="text-[1.15rem]"><Note valeur={j.note} locale={locale} /></span>
                <BoutonSuivre compact joueur={{ id: j.joueur_id, nom: j.joueur, saison: j.saison, score: j.score, valeur: j.valeur_marchande }} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
}
