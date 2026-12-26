import Link from "next/link";
import { ChoixSaison } from "@/components/ui/ChoixSaison";
import { SafeImg } from "@/components/ui/SafeImg";
import { Score } from "@/components/ui/Score";
import { lienFiche } from "@/lib/fiche";
import { titrePage } from "@/lib/fiche-meta";
import { getParam } from "@/lib/filters";
import { formatNumber, formatValeur } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { flagImageUrl, nomPays } from "@/lib/media";
import { getPaysJeunes } from "@/lib/queries/pays";
import { getSaisons } from "@/lib/queries/referentiels";

export const generateMetadata = () => titrePage((t) => t.pays.title, "/pays");

// Les pays classés sur leurs onze meilleurs jeunes.
export default async function PaysPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale, saisons] = await Promise.all([searchParams, getLocale(), getSaisons()]);
  const t = getDictionary(locale);
  const tp = t.pays;
  const saison = saisons.find((s) => s === getParam(sp, "saison")) ?? saisons[0] ?? "";
  const pays = await getPaysJeunes(saison);

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div>
            <h1 className="titre-page">{tp.title}</h1>
            <p className="text-hero-muted text-lg mt-1.5 max-w-[60ch]">{tp.subtitle}</p>
          </div>
          <ChoixSaison param="saison" valeur={saison} saisons={saisons} nom={tp.title} />
        </div>
      </section>
      <div className="wrap pt-6">
        {pays.length === 0 && <p className="text-lg">{t.common.noData}</p>}
        <ol>
          {pays.map((p, i) => (
            <li
              key={p.code}
              className="border-t border-border py-3.5 grid grid-cols-[2rem_minmax(0,1fr)] lg:grid-cols-[2rem_minmax(0,1.2fr)_minmax(0,1.3fr)_minmax(0,1.4fr)_130px] gap-x-5 gap-y-2.5 items-center"
            >
              <span className="font-display font-bold text-[1.4rem] text-text-muted">{i + 1}</span>
              <div className="min-w-0">
                <SafeImg src={flagImageUrl(p.code)} className="club-logo" />
                <Link href={`/recherche?nat=${p.code}&saison=${saison}`} className="font-bold text-[1.1rem] hover:underline">
                  {nomPays(p.code, p.nom_fr, locale)}
                </Link>
                <p className="text-text-muted">{interpolate(tp.players, { n: p.joueurs })}</p>
              </div>
              <div className="col-start-2 lg:col-start-auto">
                <p className="flex justify-between gap-3 text-[0.95rem]">
                  <span className="text-text-muted">{tp.level}</span>
                  <b className="tabular-nums">{formatNumber(p.niveau, 0, locale)}</b>
                </p>
                <span aria-hidden className="block h-2 rounded-full bg-track overflow-hidden mt-1">
                  <span className="barre block h-full rounded-full bg-primary" style={{ width: `${p.niveau}%` }} />
                </span>
              </div>
              <div className="col-start-2 lg:col-start-auto min-w-0 flex items-center justify-between gap-3">
                <p className="min-w-0">
                  <span className="block text-text-muted text-[0.95rem]">{t.clubs.best}</span>
                  <Link href={lienFiche({ joueur_id: p.meilleur_id, poste_id: p.meilleur_poste }, saison)} className="font-semibold hover:underline">
                    {p.meilleur}
                  </Link>
                </p>
                <Score valeur={p.meilleur_score} locale={locale} />
              </div>
              <p className="col-start-2 lg:col-start-auto lg:text-right">
                <span className="text-text-muted text-[0.95rem] lg:block">{t.clubs.value} </span>
                <b>{formatValeur(p.valeur, locale)}</b>
              </p>
            </li>
          ))}
        </ol>
        <p className="text-text-muted mt-4 max-w-[75ch]">{tp.minimum}</p>
      </div>
    </>
  );
}
