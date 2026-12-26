import type { Ligue } from "@/lib/constants/postes";
import { formatValeur } from "@/lib/format";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";
import type { Nationalite } from "@/lib/queries/referentiels";
import { STATS, type Recherche } from "@/lib/recherche";

export type Critere = { cles: string[]; texte: string };

/** Critères actifs d'une recherche, en clair, avec les paramètres d'URL à
 *  retirer pour les annuler. `url` : paramètres présents dans l'adresse. */
export function criteresActifs(
  r: Recherche,
  url: URLSearchParams,
  ligues: Ligue[],
  nationalites: Nationalite[],
  t: Dictionary,
  locale: string
): Critere[] {
  const tr = t.recherche;
  const liste = (cle: string, noms: string[]) =>
    url.get(cle) && noms.length ? [{ cles: [cle], texte: noms.join(", ") }] : [];
  const borne = (cle: string, avant: string, v: number | null, apres = "") =>
    v === null ? [] : [{ cles: [cle], texte: `${avant} ${v.toLocaleString(locale)}${apres}` }];
  const pieds = { Right: tr.footRight, Left: tr.footLeft, Both: tr.footBoth };

  return [
    ...liste("postes", r.postes.map((p) => t.postes.labels[p as keyof typeof t.postes.labels] ?? p)),
    ...liste("ligues", r.ligues.map((id) => ligues.find((l) => l.ligue_id === id)?.nom_complet ?? id)),
    ...liste("nat", (r.nationalites ?? []).map((id) => nationalites.find((n) => n.nationalite_id === id)?.nom_fr ?? id)),
    ...(r.valeurMin === null ? [] : [{ cles: ["valeur_min"], texte: `≥ ${formatValeur(r.valeurMin, locale)}` }]),
    ...(r.valeurMax === null ? [] : [{ cles: ["valeur_max"], texte: `≤ ${formatValeur(r.valeurMax, locale)}` }]),
    ...borne("age_min", `${tr.age} ≥`, r.ageMin),
    ...borne("age_max", `${tr.age} ≤`, r.ageMax),
    ...borne("min_min", "≥", r.minutesMin, " min"),
    ...borne("score_min", `${tr.sortScore} ≥`, r.scoreMin),
    ...borne("forme_min", `${tr.form} ≥`, r.formeMin),
    ...borne("taille_min", "≥", r.tailleMin, " cm"),
    ...(r.pied === null ? [] : [{ cles: ["pied"], texte: `${tr.foot} : ${pieds[r.pied as keyof typeof pieds]}` }]),
    ...(r.contrat === null ? [] : [{ cles: ["contrat"], texte: interpolate(tr.contractWithin, { n: r.contrat }) }]),
    ...STATS.flatMap((s) => borne(s, `${tr.statLabels[s]} ≥`, r.stats[s] ?? null)),
  ];
}
