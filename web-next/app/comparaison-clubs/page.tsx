import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { BoutonPartager } from "@/components/partage/BoutonPartager";
import { SafeImg } from "@/components/ui/SafeImg";
import { bilanSecteurs, clubsComplets, partJeunes } from "@/lib/club";
import { titrePage } from "@/lib/fiche-meta";
import { DEFAULT_AGE_MAX, getParam } from "@/lib/filters";
import { formatNumber, formatValeur } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { teamLogoUrl } from "@/lib/media";
import { getClub, getClubs, getEffectifs } from "@/lib/queries/clubs";

type Params = Promise<Record<string, string | string[] | undefined>>;

// Avec moins de secteurs comparables, on ne désigne pas de vainqueur.
const SECTEURS_MINIMUM = 4;
const COULEURS = ["var(--color-primary)", "var(--color-versus)"];

async function chargerClub(valeur: string | undefined) {
  const id = Number(valeur);
  return Number.isSafeInteger(id) && id > 0 ? getClub(id) : null;
}

export async function generateMetadata({ searchParams }: { searchParams: Params }): Promise<Metadata> {
  const sp = await searchParams;
  const [a, b] = await Promise.all([chargerClub(getParam(sp, "a")), chargerClub(getParam(sp, "b"))]);
  if (!a || !b) return titrePage((t) => t.duelClubs.title, "/comparaison-clubs");
  return { title: `${a.club.nom} / ${b.club.nom}, RadarPépites` };
}

async function bilan(id: number, saison: string) {
  const championnat = clubsComplets(id, await getEffectifs(id, saison));
  const jeunes = championnat.filter((j) => j.equipe_id === id && j.age !== null && j.age <= DEFAULT_AGE_MAX);
  return {
    secteurs: bilanSecteurs(id, championnat),
    part: partJeunes(id, championnat, DEFAULT_AGE_MAX).part,
    jeunes: jeunes.length,
    valeur: jeunes.reduce((s, j) => s + (j.valeur_marchande ?? 0), 0),
  };
}

// Deux clubs face à face, secteur par secteur.
export default async function ComparaisonClubsPage({ searchParams }: { searchParams: Params }) {
  const [sp, locale, liste] = await Promise.all([searchParams, getLocale(), getClubs()]);
  const t = getDictionary(locale);
  const td = t.duelClubs;
  const [a, b] = await Promise.all([chargerClub(getParam(sp, "a")), chargerClub(getParam(sp, "b"))]);
  const deux = a && b && a.club.equipe_id !== b.club.equipe_id ? [a, b] : null;
  const saisons = deux ? deux[0].saisons.filter((s) => deux[1].saisons.includes(s)) : [];
  const saison = saisons.find((s) => s === getParam(sp, "saison")) ?? saisons[0];
  const bilans = deux && saison ? await Promise.all(deux.map((c) => bilan(c.club.equipe_id, saison))) : null;

  const secteurs = bilans
    ? bilans[0].secteurs.map((s, i) => {
        const cotes = [s, bilans[1].secteurs[i]];
        // Arrondis d'abord : deux chiffres affichés égaux ne font pas de vainqueur.
        return { secteur: s.secteur, cotes, notes: cotes.map((c) => (c.niveau === null ? null : Math.round(c.niveau))) };
      })
    : [];
  const comparables = secteurs.filter((s) => !s.notes.includes(null));
  const gagne = (notes: (number | null)[], i: number) => {
    const [n, autre] = [notes[i], notes[1 - i]];
    return n !== null && autre !== null && n > autre;
  };
  const gagnes = [0, 1].map((i) => comparables.filter((s) => gagne(s.notes, i)).length);
  const devant = gagnes[0] >= gagnes[1] ? 0 : 1;
  const ligues = [...new Set(liste.map((c) => c.ligue))];

  const titre =
    !deux || comparables.length === 0 ? td.title
    : comparables.length < SECTEURS_MINIMUM ? `${deux[0].club.nom} / ${deux[1].club.nom}`
    : gagnes[0] === gagnes[1] ? td.even
    : interpolate(td.leads, { club: deux[devant].club.nom, n: gagnes[devant], total: comparables.length });

  const faits: [string, string[]][] = bilans
    ? [
        [t.club.youngCount, bilans.map((x) => String(x.jeunes))],
        [t.club.youngShare, bilans.map((x) => `${formatNumber(x.part, 0, locale)} %`)],
        [t.club.youngValue, bilans.map((x) => (x.valeur > 0 ? formatValeur(x.valeur, locale) : "–"))],
      ]
    : [];

  const choix = (nom: "a" | "b", label: string, valeur: number | undefined) => (
    <label className="flex-1 basis-[220px] min-w-0">
      <span className="block text-hero-muted mb-1">{label}</span>
      <select name={nom} defaultValue={valeur ?? ""} required className="champ champ-hero">
        <option value="" disabled>{td.choose}</option>
        {ligues.map((l) => (
          <optgroup key={l} label={l}>
            {liste.filter((c) => c.ligue === l).map((c) => <option key={c.equipe_id} value={c.equipe_id}>{c.nom}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="titre-page">{titre}</h1>
            {comparables.length > 0 && <BoutonPartager titre={titre} />}
          </div>
          {/* key : les listes suivent l'adresse après un retour en arrière. */}
          <Form key={`${a?.club.equipe_id}-${b?.club.equipe_id}-${saison}`} action="/comparaison-clubs" className="flex flex-wrap items-end gap-2.5">
            {choix("a", td.first, a?.club.equipe_id)}
            {choix("b", td.second, b?.club.equipe_id)}
            {saisons.length > 0 && (
              <select name="saison" defaultValue={saison} aria-label={t.common.season} className="champ champ-hero !w-auto">
                {saisons.map((s) => <option key={s} value={s}>{t.common.season} {s}</option>)}
              </select>
            )}
            <button type="submit" className="btn btn-accent">{td.submit}</button>
          </Form>
        </div>
      </section>

      {deux && (
        <div className="wrap pt-8">
          {comparables.length === 0 ? (
            <p className="text-lg">{saisons.length === 0 ? td.noCommon : td.tooFew}</p>
          ) : (
            <>
              <p className="text-text-muted max-w-[75ch] mb-5">{interpolate(td.hint, { season: saison })}</p>
              <div className="grid grid-cols-2 gap-6 mb-4">
                {deux.map((c, i) => (
                  <Link
                    key={c.club.equipe_id}
                    href={`/club?id=${c.club.equipe_id}&saison=${saison}`}
                    className={`font-display font-bold text-[1.6rem] md:text-[2rem] leading-tight hover:underline ${i === 1 ? "text-right" : ""}`}
                    style={{ color: COULEURS[i] }}
                  >
                    <SafeImg src={teamLogoUrl(c.club.team_id_ss)} className="club-logo" />
                    {c.club.nom}
                  </Link>
                ))}
              </div>
              <ul>
                {secteurs.map((s) => (
                  <li key={s.secteur} className="border-t border-border py-3 grid grid-cols-2 gap-x-6 gap-y-1.5">
                    <h2 className="col-span-2 text-center font-semibold">{t.club.sectors[s.secteur]}</h2>
                    {s.notes.map((n, i) => (
                      <div key={i} className={`flex flex-col gap-1.5 ${i === 1 ? "items-end text-right" : ""}`}>
                        <p>
                          <b className="text-xl tabular-nums" style={{ color: gagne(s.notes, i) ? COULEURS[i] : "var(--color-text-muted)" }}>{n ?? "–"}</b>
                          <span className="block text-text-muted text-[0.95rem]">
                            {s.cotes[i].rang === null ? t.club.noScore : interpolate(t.club.rankOf, { n: s.cotes[i].rang, total: s.cotes[i].clubs })}
                          </span>
                        </p>
                        {/* Les barres se rejoignent au milieu. */}
                        <span aria-hidden className={`flex w-full h-[18px] rounded-[3px] bg-track ${i === 0 ? "justify-end" : ""}`}>
                          <span className="block h-full rounded-[3px]" style={{ width: `${n ?? 0}%`, background: COULEURS[i] }} />
                        </span>
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
              <dl className="mt-6">
                {faits.map(([label, valeurs]) => (
                  <div key={label} className="border-t border-border py-3 grid grid-cols-[1fr_minmax(0,1.6fr)_1fr] gap-3 items-baseline">
                    <dt className="col-start-2 row-start-1 text-center text-text-muted">{label}</dt>
                    <dd className="col-start-1 row-start-1 font-bold text-lg">{valeurs[0]}</dd>
                    <dd className="col-start-3 row-start-1 font-bold text-lg text-right">{valeurs[1]}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </div>
      )}
    </>
  );
}
