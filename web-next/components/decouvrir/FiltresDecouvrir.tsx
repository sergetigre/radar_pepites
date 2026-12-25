"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/components/i18n/I18nProvider";
import type { Ligue } from "@/lib/constants/postes";
import { DEFAULT_AGE_MAX, DEFAULT_MIN_MIN } from "@/lib/filters";
import type { Nationalite } from "@/lib/queries/referentiels";

const MINUTES = [0, 450, 900, 1350, 1800];
const AGES = [18, 19, 20, 21, 22, 23];

// Les filtres sont dans l'URL. Une valeur égale au défaut n'y est pas écrite.
export function FiltresDecouvrir({
  valeurs,
  saisons,
  ligues,
  nationalites,
}: {
  valeurs: { saison: string; ligues: string; nat: string; min_min: string; age_max: string };
  saisons: string[];
  ligues: Ligue[];
  nationalites: Nationalite[];
}) {
  const router = useRouter();
  const { t, tf } = useI18n();
  const td = t.decouvrir;
  const defauts = {
    saison: saisons[0] ?? "",
    ligues: "",
    nat: "",
    min_min: String(DEFAULT_MIN_MIN),
    age_max: String(DEFAULT_AGE_MAX),
  };

  const lier = (cle: keyof typeof valeurs, libelle: string) => ({
    "aria-label": libelle,
    value: valeurs[cle],
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
      const p = new URLSearchParams();
      for (const [k, v] of Object.entries({ ...valeurs, [cle]: e.target.value }))
        if (v !== defauts[k as keyof typeof defauts]) p.set(k, v);
      router.push(p.size ? `/?${p}` : "/", { scroll: false });
    },
    className: "champ champ-hero",
  });
  // Une valeur venue d'un lien partagé (ex. min_min=700) reste proposée.
  const avec = (liste: number[], v: string) =>
    [...new Set([...liste, Number(v)])].filter(Number.isFinite).sort((a, b) => a - b);

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <select {...lier("saison", t.common.season)}>
        {saisons.map((s) => <option key={s} value={s}>{t.common.season} {s}</option>)}
      </select>
      <select {...lier("age_max", t.recherche.age)}>
        {avec(AGES, valeurs.age_max).map((a) => <option key={a} value={a}>{tf(td.upToAge, { n: a })}</option>)}
      </select>
      <select {...lier("ligues", t.recherche.leagues)} className="champ champ-hero col-span-2">
        <option value="">{td.allLeagues}</option>
        {ligues.map((l) => <option key={l.ligue_id} value={l.ligue_id}>{l.nom_complet}</option>)}
        {valeurs.ligues.includes(",") && <option value={valeurs.ligues}>{valeurs.ligues.replaceAll(",", ", ")}</option>}
      </select>
      <select {...lier("nat", t.recherche.nationality)} className="champ champ-hero col-span-2">
        <option value="">{td.allCountries}</option>
        {nationalites.map((n) => <option key={n.nationalite_id} value={n.nationalite_id}>{n.nom_fr}</option>)}
        {valeurs.nat.includes(",") && <option value={valeurs.nat}>{valeurs.nat.replaceAll(",", ", ")}</option>}
      </select>
      <select {...lier("min_min", t.recherche.minutes)} className="champ champ-hero col-span-2">
        {avec(MINUTES, valeurs.min_min).map((m) => <option key={m} value={m}>{tf(td.minMinutes, { n: m })}</option>)}
      </select>
    </div>
  );
}
