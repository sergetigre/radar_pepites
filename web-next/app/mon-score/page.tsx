import Form from "next/form";
import Link from "next/link";
import { BoutonSuivre } from "@/components/liste/BoutonSuivre";
import { BoutonPartager } from "@/components/partage/BoutonPartager";
import { SafeImg } from "@/components/ui/SafeImg";
import { Score } from "@/components/ui/Score";
import { SECTEURS, type Secteur } from "@/lib/club";
import { lienFiche } from "@/lib/fiche";
import { titrePage } from "@/lib/fiche-meta";
import { DEFAULT_AGE_MAX, getParam } from "@/lib/filters";
import { formatNumber, formatValeur } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { teamLogoUrl } from "@/lib/media";
import { getLigues, getSaisons } from "@/lib/queries/referentiels";
import { getRangsJeunes } from "@/lib/queries/score-perso";
import { MINUTES_FIABLES, MINUTES_FIABLES_GARDIEN, POSTES_CHAMP } from "@/lib/recherche";
import { lireCriteres } from "@/lib/remplacants";
import { lirePoids, MODELES, NIVEAUX, scorePerso, STATS_CHAMP, STATS_GK, type Modele, type StatPerso } from "@/lib/score-perso";

export const generateMetadata = () => titrePage((t) => t.perso.title, "/mon-score");

const AFFICHES = 50;
const SECTEURS_CHAMP = (Object.keys(SECTEURS) as Secteur[]).filter((s) => s !== "gardien");

// Le visiteur dit ce qui compte pour lui, les joueurs sont classés selon ses choix.
export default async function MonScorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale, ligues, saisons] = await Promise.all([searchParams, getLocale(), getLigues(), getSaisons()]);
  const t = getDictionary(locale);
  const tp = t.perso;
  const gardiens = getParam(sp, "gardiens") === "1";
  const stats: readonly StatPerso[] = gardiens ? STATS_GK : STATS_CHAMP;
  const poids = lirePoids(sp, gardiens);
  const saison = saisons.find((s) => s === getParam(sp, "saison")) ?? saisons[0] ?? "";
  const secteur = SECTEURS_CHAMP.find((s) => s === getParam(sp, "secteur")) ?? "";
  const { ageMax, ligue } = lireCriteres(sp, ligues.map((l) => l.ligue_id), DEFAULT_AGE_MAX);
  const avecNiveau = getParam(sp, "championnat") !== "ignorer";
  const postes = gardiens ? ["GK"] : secteur ? [...SECTEURS[secteur]] : POSTES_CHAMP;
  const nomPoste = (p: string) => t.postes.labels[p as keyof typeof t.postes.labels] ?? p;

  const classes = (await getRangsJeunes(saison, ligue, postes, ageMax))
    .flatMap((j) => {
      const brut = scorePerso(j, poids);
      return brut === null ? [] : [{ ...j, perso: avecNiveau ? brut * (j.coefficient ?? 1) : brut }];
    })
    .sort((a, b) => b.perso - a.perso || (b.score ?? 0) - (a.score ?? 0));
  const choisies = stats.filter((s) => poids[s]).sort((a, b) => poids[b]! - poids[a]!);

  // Un modèle ne change que les importances : la sélection de joueurs reste.
  const lienModele = (m: Modele) => {
    const p = new URLSearchParams({ saison, secteur, ligue, age_max: String(ageMax), championnat: avecNiveau ? "" : "ignorer" });
    for (const [s, n] of Object.entries(MODELES[m])) p.set(s, String(n));
    return `/mon-score?${p}`;
  };
  const actif = (m: Modele) => {
    const attendu = Object.entries(MODELES[m]);
    return attendu.length === choisies.length && attendu.every(([s, n]) => poids[s as StatPerso] === n);
  };
  const libelle = "font-semibold flex flex-col gap-1.5";

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div>
            <h1 className="titre-page">{tp.title}</h1>
            <p className="text-hero-muted text-lg mt-1.5 max-w-[62ch]">{tp.subtitle}</p>
          </div>
          <BoutonPartager titre={tp.title} />
        </div>
      </section>
      <div className="wrap pt-7 grid lg:grid-cols-[320px_minmax(0,1fr)] gap-x-12 gap-y-8 items-start">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap gap-2">
            <Link href="/mon-score" scroll={false} className="puce" aria-current={!gardiens || undefined}>{t.recherche.fieldPlayers}</Link>
            <Link href="/mon-score?gardiens=1" scroll={false} className="puce" aria-current={gardiens || undefined}>{t.recherche.goalkeepers}</Link>
          </div>
          {!gardiens && (
            <div>
              <h2 className="font-semibold mb-1.5">{tp.presets}</h2>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(MODELES) as Modele[]).map((m) => (
                  <Link key={m} href={lienModele(m)} scroll={false} className="puce" aria-current={actif(m) || undefined}>{tp.models[m]}</Link>
                ))}
              </div>
            </div>
          )}
          {/* key : le formulaire repart de l'URL à chaque navigation */}
          <Form key={JSON.stringify([poids, saison, secteur, ligue, ageMax, avecNiveau])} action="/mon-score" scroll={false} className="flex flex-col gap-5">
            {gardiens && <input type="hidden" name="gardiens" value="1" />}
            <fieldset>
              <legend className="font-semibold mb-2">{tp.importance}</legend>
              <div className="flex flex-col gap-2">
                {stats.map((s) => (
                  <label key={s} className="grid grid-cols-[minmax(0,1fr)_150px] items-center gap-3">
                    {t.metrics[s]}
                    <select name={s} defaultValue={poids[s] ?? 0} className={`champ ${poids[s] ? "font-semibold" : "text-text-muted"}`}>
                      {NIVEAUX.map((n) => <option key={n} value={n}>{tp.levels[n]}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-x-3 gap-y-4 border-t border-border pt-4">
              {!gardiens && (
                <label className={libelle}>
                  {t.recherche.position}
                  <select name="secteur" defaultValue={secteur} className="champ font-normal">
                    <option value="">{t.affaires.allPositions}</option>
                    {SECTEURS_CHAMP.map((s) => <option key={s} value={s}>{t.club.sectors[s]}</option>)}
                  </select>
                </label>
              )}
              <label className={libelle}>
                {t.recherche.leagues}
                <select name="ligue" defaultValue={ligue} className="champ font-normal">
                  <option value="">{t.decouvrir.allLeagues}</option>
                  {ligues.map((l) => <option key={l.ligue_id} value={l.ligue_id}>{l.nom_complet}</option>)}
                </select>
              </label>
              <label className={libelle}>
                {t.remplacants.ageMax}
                <select name="age_max" defaultValue={ageMax} className="champ font-normal">
                  {[23, 22, 21, 20, 19].map((a) => <option key={a} value={a}>{interpolate(t.decouvrir.upToAge, { n: a })}</option>)}
                </select>
              </label>
              <label className={libelle}>
                {t.common.season}
                <select name="saison" defaultValue={saison} className="champ font-normal">
                  {saisons.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className={`${libelle} col-span-2`}>
                {tp.leagueLevel}
                <select name="championnat" defaultValue={avecNiveau ? "" : "ignorer"} className="champ font-normal">
                  <option value="">{tp.leagueOn}</option>
                  <option value="ignorer">{tp.leagueOff}</option>
                </select>
              </label>
            </div>
            <button type="submit" className="btn btn-primary">{tp.submit}</button>
          </Form>
        </div>

        <section className="min-w-0">
          <h2 className="titre">{choisies.length ? interpolate(tp.ranking, { n: classes.length.toLocaleString(locale) }) : tp.chooseOne}</h2>
          {choisies.length > 0 && (
            <p className="text-text-muted mt-1 mb-3 max-w-[75ch]">
              {interpolate(tp.hint, { n: gardiens ? MINUTES_FIABLES_GARDIEN : MINUTES_FIABLES })}
            </p>
          )}
          {choisies.length > 0 && classes.length === 0 && <p className="text-lg">{t.recherche.noResults}</p>}
          <ol>
            {classes.slice(0, AFFICHES).map((j, i) => (
              <li key={j.joueur_id} className="border-t border-border py-3 flex items-center gap-x-3 sm:gap-x-4">
                <b className="w-7 shrink-0 text-right font-display text-[1.3rem] text-text-muted">{i + 1}</b>
                <div className="min-w-0 flex-1">
                  <Link href={lienFiche(j, saison)} className="font-bold text-[1.1rem] hover:underline">{j.joueur}</Link>
                  <p className="text-text-muted">
                    <SafeImg src={teamLogoUrl(j.team_id_ss)} className="club-logo" /> {j.equipe}, {nomPoste(j.poste_id)}, {j.age} {t.common.years}
                    {j.valeur_marchande !== null && `, ${formatValeur(j.valeur_marchande, locale)}`}
                  </p>
                  <p className="text-[0.95rem] flex flex-wrap gap-x-4">
                    {choisies.slice(0, 4).map((s) => (
                      <span key={s} className="whitespace-nowrap">{t.metrics[s]} <b>{formatNumber(j[s], 0, locale)}</b></span>
                    ))}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <Score valeur={j.perso} locale={locale} />
                  <span className="hidden sm:block text-sm text-text-muted mt-1">Score Pépite {formatNumber(j.score, 0, locale)}</span>
                </div>
                <BoutonSuivre compact joueur={{ id: j.joueur_id, nom: j.joueur, saison, score: j.score, valeur: j.valeur_marchande }} />
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
