import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Terrain } from "@/components/decouvrir/Terrain";
import { BoutonSuivre } from "@/components/liste/BoutonSuivre";
import { BoutonPartager } from "@/components/partage/BoutonPartager";
import { Icon } from "@/components/ui/Icon";
import { Score } from "@/components/ui/Score";
import { titrePage } from "@/lib/fiche-meta";
import { lienFiche } from "@/lib/fiche";
import { formatNumber, formatValeur } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { PLACES } from "@/lib/onze";
import { equipeDemandee } from "@/lib/queries/equipe";
import { getLigues, getSaisons } from "@/lib/queries/referentiels";
import { MINUTES_FIABLES, MINUTES_FIABLES_GARDIEN } from "@/lib/recherche";

export async function generateMetadata({ searchParams }: PageProps<"/equipe">): Promise<Metadata> {
  const [sp, locale, base] = await Promise.all([searchParams, getLocale(), titrePage((t) => t.equipe.link, "/equipe")]);
  const p = new URLSearchParams({ lang: locale });
  for (const cle of ["budget", "saison", "age_max", "ligue", "sans"]) if (typeof sp[cle] === "string") p.set(cle, sp[cle]);
  return {
    ...base,
    openGraph: { title: getDictionary(locale).equipe.link, siteName: "RadarPépites", images: [{ url: `/api/equipe-image?${p}`, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" },
  };
}

// Le meilleur onze de jeunes pour un budget. Tout est dans l'URL : l'équipe
// se partage par son lien, joueurs écartés compris (`sans`).
export default async function EquipePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale, ligues, saisons] = await Promise.all([searchParams, getLocale(), getLigues(), getSaisons()]);
  const t = getDictionary(locale);
  const te = t.equipe;
  const { saison, criteres: c, millions, budget, sans, equipe, params } = await equipeDemandee(sp, ligues.map((l) => l.ligue_id), saisons);
  const lien = (ecartes: number[]) => `/equipe?${params(ecartes)}`;
  const image = `/api/equipe-image?${params(sans)}&lang=${locale}`;
  const valeur = equipe?.reduce((s, j) => s + j.valeur_marchande, 0) ?? 0;
  const moyenne = (cle: "score" | "age") => (equipe ?? []).reduce((s, j) => s + j[cle], 0) / PLACES.length;
  const faits: [string, string][] = [
    [te.average, formatNumber(moyenne("score"), 0, locale)],
    [te.spent, formatValeur(valeur, locale)],
    [te.left, formatValeur(budget - valeur, locale)],
    [te.averageAge, `${formatNumber(moyenne("age"), 1, locale)} ${t.common.years}`],
  ];

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 md:py-10 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-7 lg:gap-11 items-center">
          <div className="flex flex-col gap-5">
            <h1 className="font-display font-bold text-[2.6rem] md:text-[3.4rem] leading-[0.98] text-balance">
              {interpolate(te.title, { value: formatValeur(budget, locale) })}
            </h1>
            <p className="text-lg text-hero-muted">{te.subtitle}</p>
            <Form action="/equipe" scroll={false} className="grid grid-cols-2 gap-3 items-end">
              <label className="font-semibold flex flex-col gap-1.5">
                {te.budget}
                <input key={millions} name="budget" inputMode="decimal" defaultValue={millions} className="champ champ-hero font-normal" />
              </label>
              <label className="font-semibold flex flex-col gap-1.5">
                {t.remplacants.ageMax}
                <select name="age_max" defaultValue={c.ageMax} className="champ champ-hero font-normal">
                  {[23, 22, 21, 20, 19].map((a) => (
                    <option key={a} value={a}>{interpolate(t.decouvrir.upToAge, { n: a })}</option>
                  ))}
                </select>
              </label>
              <label className="font-semibold flex flex-col gap-1.5">
                {t.recherche.leagues}
                <select name="ligue" defaultValue={c.ligue} className="champ champ-hero font-normal">
                  <option value="">{t.decouvrir.allLeagues}</option>
                  {ligues.map((l) => <option key={l.ligue_id} value={l.ligue_id}>{l.nom_complet}</option>)}
                </select>
              </label>
              <label className="font-semibold flex flex-col gap-1.5">
                {t.common.season}
                <select name="saison" defaultValue={saison} className="champ champ-hero font-normal">
                  {saisons.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              {sans.length > 0 && <input type="hidden" name="sans" value={sans.join()} />}
              <button type="submit" className="btn btn-accent col-span-2">{te.submit}</button>
            </Form>
            <div className="flex flex-wrap gap-2.5">
              <BoutonPartager titre={interpolate(te.title, { value: formatValeur(budget, locale) })} />
              {equipe && (
                <a href={image} download={`equipe ${millions}M.png`} className="btn btn-hero">
                  <Icon name="download" size={20} />
                  {t.fiche.downloadImage}
                </a>
              )}
            </div>
            {sans.length > 0 && (
              <Link href={lien([])} scroll={false} className="font-bold underline">{interpolate(te.reset, { n: sans.length })}</Link>
            )}
          </div>
          {equipe ? (
            <Terrain
              places={PLACES.map((p, i) => ({ ...p, joueurs: [equipe[i]] }))}
              saison={saison}
              t={t}
            />
          ) : (
            <p className="text-lg">{te.none}</p>
          )}
        </div>
      </section>

      {equipe && (
        <div className="wrap pt-8">
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-4 mb-8">
            {faits.map(([l, v]) => (
              <div key={l}>
                <dt className="text-text-muted">{l}</dt>
                <dd className="font-display font-bold text-[2.1rem] leading-tight">{v}</dd>
              </div>
            ))}
          </dl>
          <h2 className="titre mb-3">{te.players}</h2>
          <ul className="max-w-[1080px]">
            {equipe.map((j) => (
              <li key={j.joueur_id} className="border-t border-border py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                <div className="min-w-0 basis-[230px] flex-1">
                  <Link href={lienFiche(j, saison)} className="font-bold text-[1.1rem] hover:underline">{j.joueur}</Link>
                  <p className="text-text-muted">
                    {t.postes.labels[j.poste_id as keyof typeof t.postes.labels]}, {j.age} {t.common.years}, {j.equipe}, {j.ligue}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <b className="whitespace-nowrap">{formatValeur(j.valeur_marchande, locale)}</b>
                  <Score valeur={j.score} locale={locale} />
                  <BoutonSuivre compact joueur={{ id: j.joueur_id, nom: j.joueur, saison, score: j.score, valeur: j.valeur_marchande }} />
                  <Link
                    href={lien([...sans, j.joueur_id])}
                    scroll={false}
                    aria-label={interpolate(te.excludeName, { name: j.joueur })}
                    className="font-bold text-primary underline min-h-[38px] flex items-center"
                  >
                    {te.exclude}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-text-muted mt-5 max-w-[80ch]">{interpolate(te.hint, { n: MINUTES_FIABLES, gk: MINUTES_FIABLES_GARDIEN })}</p>
        </div>
      )}
    </>
  );
}
