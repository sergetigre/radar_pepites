import Form from "next/form";
import Link from "next/link";
import { BoutonSuivre } from "@/components/liste/BoutonSuivre";
import { SafeImg } from "@/components/ui/SafeImg";
import { Score } from "@/components/ui/Score";
import type { Ligue } from "@/lib/constants/postes";
import { lienFiche } from "@/lib/fiche";
import { DEFAULT_AGE_MAX } from "@/lib/filters";
import { formatValeur } from "@/lib/format";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";
import { ligueLogoInvert, ligueLogoUrl, teamLogoUrl } from "@/lib/media";
import type { Remplacant } from "@/lib/queries/remplacants";
import type { CriteresRemplacant } from "@/lib/remplacants";

export function Remplacants({
  cible,
  poste,
  resultat,
  criteres,
  ligues,
  locale,
  t,
}: {
  cible: { joueur_id: number; saison_id: string; nom_complet: string; valeur_marchande: number | null };
  poste: string;
  resultat: { total: number; joueurs: Remplacant[] };
  criteres: CriteresRemplacant;
  ligues: Ligue[];
  locale: string;
  t: Dictionary;
}) {
  const tr = t.remplacants;
  const gk = poste === "GK";
  const liste = (stats: string[]) => stats.map((s) => t.metrics[s as keyof typeof t.metrics]).join(", ");

  // Écart avec la valeur du joueur à remplacer, quand les deux sont connues.
  const ecart = (valeur: number | null) => {
    if (valeur === null || !cible.valeur_marchande || valeur >= cible.valeur_marchande) return null;
    return interpolate(tr.cheaper, { value: formatValeur(cible.valeur_marchande - valeur, locale) });
  };

  return (
    <>
      <h2 className="titre mb-2">{interpolate(tr.title, { name: cible.nom_complet })}</h2>
      <p className="text-text-muted mb-5 max-w-[70ch]">{interpolate(tr.hint, { season: cible.saison_id })}</p>

      <Form action={gk ? "/radar-gk" : "/radar-joueur"} scroll={false} className="flex flex-wrap items-end gap-3 mb-6">
        <input type="hidden" name="joueur_id" value={cible.joueur_id} />
        <input type="hidden" name="saison" value={cible.saison_id} />
        <input type="hidden" name="vue" value="similaires" />
        <label className="font-semibold flex flex-col gap-1.5 w-[130px]">
          {tr.budget}
          <input
            name="budget"
            inputMode="decimal"
            defaultValue={criteres.budget ?? ""}
            placeholder={cible.valeur_marchande ? String(Math.ceil(cible.valeur_marchande / 1_000_000)) : "10"}
            className="champ font-normal"
          />
        </label>
        <label className="font-semibold flex flex-col gap-1.5">
          {tr.ageMax}
          <select name="age_max" defaultValue={criteres.ageMax} className="champ font-normal !w-auto">
            {[23, 22, 21, 20, 19, 18].map((a) => (
              <option key={a} value={a}>{interpolate(t.decouvrir.upToAge, { n: a })}</option>
            ))}
          </select>
        </label>
        <label className="font-semibold flex flex-col gap-1.5">
          {t.recherche.leagues}
          <select name="ligue" defaultValue={criteres.ligue} className="champ font-normal !w-auto">
            <option value="">{t.decouvrir.allLeagues}</option>
            {ligues.map((l) => <option key={l.ligue_id} value={l.ligue_id}>{l.nom_complet}</option>)}
          </select>
        </label>
        <label className="font-semibold flex flex-col gap-1.5">
          {t.recherche.foot}
          <select name="pied" defaultValue={criteres.pied} className="champ font-normal !w-auto">
            <option value="">{t.recherche.anyFoot}</option>
            <option value="Right">{t.recherche.footRight}</option>
            <option value="Left">{t.recherche.footLeft}</option>
          </select>
        </label>
        <button type="submit" className="btn btn-primary">{tr.submit}</button>
      </Form>

      {resultat.joueurs.length === 0 ? (
        <p className="text-lg">
          {criteres.budget || criteres.ligue || criteres.pied || criteres.ageMax < DEFAULT_AGE_MAX ? tr.none : t.common.insufficientData}
        </p>
      ) : (
        <ul className="max-w-[980px]">
          {resultat.joueurs.map((j) => (
            <li key={j.joueur_id} className="apparait border-t border-border py-3.5 grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_170px_220px] gap-x-6 gap-y-2.5 items-center">
              <div className="min-w-0">
                <Link href={lienFiche({ ...j, poste_id: poste }, cible.saison_id)} className="font-bold text-[1.1rem] hover:underline">
                  {j.joueur}
                </Link>
                <p className="flex flex-wrap items-center gap-x-1.5 text-text-muted">
                  <span>{j.age} {t.common.years},</span>
                  <SafeImg src={teamLogoUrl(j.team_id_ss)} className="club-logo" />
                  <span>{j.equipe},</span>
                  <SafeImg src={ligueLogoUrl(j.ligue_id)} className={`ligue-logo${ligueLogoInvert(j.ligue_id) ? " ligue-logo-invert" : ""}`} />
                  <span>{j.ligue}</span>
                </p>
                {j.communs.length > 0 && <p className="text-[0.95rem] mt-1">{interpolate(tr.shared, { stats: liste(j.communs) })}</p>}
                {j.mieux.length > 0 && <p className="text-[0.95rem] font-semibold text-good">{interpolate(tr.better, { stats: liste(j.mieux) })}</p>}
              </div>
              <div className="col-span-2 md:col-span-1 md:row-auto row-start-2">
                <p className="flex justify-between text-[0.95rem]">
                  <span className="text-text-muted">{tr.likeness}</span>
                  <b className="tabular-nums">{Math.round(j.ressemblance)} %</b>
                </p>
                <div className="h-2 rounded bg-track mt-1 overflow-hidden">
                  <div className="barre h-full bg-primary rounded" style={{ width: `${j.ressemblance}%` }} />
                </div>
              </div>
              <div className="flex items-center justify-end gap-4 text-right">
                <span>
                  <b className="block whitespace-nowrap">{formatValeur(j.valeur_marchande, locale)}</b>
                  {ecart(j.valeur_marchande) && <span className="block text-sm text-good whitespace-nowrap">{ecart(j.valeur_marchande)}</span>}
                </span>
                <Score valeur={j.score} locale={locale} />
                <BoutonSuivre compact joueur={{ id: j.joueur_id, nom: j.joueur, saison: cible.saison_id, score: j.score, valeur: j.valeur_marchande }} />
              </div>
              <Link
                href={`/comparaison${gk ? "-gk" : ""}?joueur_a=${cible.joueur_id}&saison_a=${cible.saison_id}&joueur_b=${j.joueur_id}&saison_b=${cible.saison_id}`}
                className="col-span-2 md:col-span-3 justify-self-start text-primary font-semibold underline min-h-[28px]"
              >
                {tr.compareBoth}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
