import Form from "next/form";
import Link from "next/link";
import { BoutonSuivre } from "@/components/liste/BoutonSuivre";
import { SafeImg } from "@/components/ui/SafeImg";
import { Score } from "@/components/ui/Score";
import { bonnesAffaires, SCORE_MINIMUM } from "@/lib/affaires";
import { SECTEURS, type Secteur } from "@/lib/club";
import { lienFiche } from "@/lib/fiche";
import { titrePage } from "@/lib/fiche-meta";
import { getParam } from "@/lib/filters";
import { formatNumber, formatValeur } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { teamLogoUrl } from "@/lib/media";
import { getJeunesEvalues } from "@/lib/queries/affaires";
import { getLigues, getSaisons } from "@/lib/queries/referentiels";

export const generateMetadata = () => titrePage((t) => t.affaires.title, "/bonnes-affaires");

const AFFICHES = 40;

// Les jeunes bien moins chers que ceux du même niveau.
export default async function BonnesAffairesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale, ligues, toutes] = await Promise.all([searchParams, getLocale(), getLigues(), getSaisons()]);
  const t = getDictionary(locale);
  const ta = t.affaires;
  // La base ne connaît que la valeur actuelle : une saison ancienne n'aurait pas de sens.
  const saisons = toutes.slice(0, 2);
  const saison = saisons.find((s) => s === getParam(sp, "saison")) ?? saisons[0] ?? "";
  const ligue = ligues.find((l) => l.ligue_id === getParam(sp, "ligue"))?.ligue_id ?? "";
  const secteur = (Object.keys(SECTEURS) as Secteur[]).find((s) => s === getParam(sp, "secteur")) ?? "";
  const nomPoste = (p: string) => t.postes.labels[p as keyof typeof t.postes.labels] ?? p;

  // Comparer à tous les championnats d'abord, filtrer ensuite.
  const affaires = bonnesAffaires(await getJeunesEvalues(saison))
    .filter((j) => (!ligue || j.ligue_id === ligue) && (!secteur || (SECTEURS[secteur] as readonly string[]).includes(j.poste_id)))
    .slice(0, AFFICHES);

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div>
            <h1 className="titre-page">{ta.title}</h1>
            <p className="text-hero-muted text-lg mt-1.5 max-w-[60ch]">{ta.subtitle}</p>
          </div>
          <Form action="/bonnes-affaires" className="flex flex-wrap gap-2.5">
            <select name="secteur" defaultValue={secteur} aria-label={t.recherche.position} className="champ champ-hero !w-auto">
              <option value="">{ta.allPositions}</option>
              {(Object.keys(SECTEURS) as Secteur[]).map((s) => <option key={s} value={s}>{t.club.sectors[s]}</option>)}
            </select>
            <select name="ligue" defaultValue={ligue} aria-label={t.recherche.leagues} className="champ champ-hero !w-auto">
              <option value="">{t.decouvrir.allLeagues}</option>
              {ligues.map((l) => <option key={l.ligue_id} value={l.ligue_id}>{l.nom_complet}</option>)}
            </select>
            <select name="saison" defaultValue={saison} aria-label={t.common.season} className="champ champ-hero !w-auto">
              {saisons.map((s) => <option key={s} value={s}>{t.common.season} {s}</option>)}
            </select>
            <button type="submit" className="btn btn-accent">{t.clubs.submit}</button>
          </Form>
        </div>
      </section>

      <div className="wrap pt-6">
        {affaires.length === 0 && <p className="text-lg">{ta.none}</p>}
        <ul>
          {affaires.map((j) => (
            <li
              key={j.joueur_id}
              className="border-t border-border py-3.5 grid grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.5fr)_170px_auto] gap-x-7 gap-y-2.5 items-center"
            >
              <div className="min-w-0">
                <Link href={lienFiche(j, saison)} className="font-bold text-[1.1rem] hover:underline">{j.joueur}</Link>
                <p className="text-text-muted">
                  <SafeImg src={teamLogoUrl(j.team_id_ss)} className="club-logo" />
                  {j.equipe}, {nomPoste(j.poste_id)}, {j.age} {t.common.years}
                </p>
              </div>
              <div className="col-span-2 row-start-2 lg:col-span-1 lg:row-start-auto">
                <p className="flex justify-between gap-3">
                  <span><span className="text-text-muted">{ta.value} </span><b>{formatValeur(j.valeur_marchande, locale)}</b></span>
                  <span><span className="text-text-muted">{ta.reference} </span><b>{formatValeur(j.reference, locale)}</b></span>
                </p>
                <span aria-hidden className="block h-2 rounded-full bg-track overflow-hidden mt-1">
                  <span className="barre block h-full rounded-full bg-primary" style={{ width: `${100 * j.part}%` }} />
                </span>
              </div>
              <b className="col-span-2 lg:col-span-1 text-good">{interpolate(ta.cheaper, { n: formatNumber(100 * (1 - j.part), 0, locale) })}</b>
              <div className="col-start-2 row-start-1 lg:col-start-auto lg:row-start-auto flex items-center gap-3">
                <Score valeur={j.score} locale={locale} />
                <BoutonSuivre compact joueur={{ id: j.joueur_id, nom: j.joueur, saison, score: j.score, valeur: j.valeur_marchande }} />
              </div>
            </li>
          ))}
        </ul>
        <h2 className="sous-titre mt-8 mb-1.5">{ta.how}</h2>
        <p className="max-w-[75ch]">{interpolate(ta.howText, { score: SCORE_MINIMUM })}</p>
        <p className="max-w-[75ch] mt-2">{ta.caution}</p>
      </div>
    </>
  );
}
