"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { useI18n } from "@/components/i18n/I18nProvider";
import type { Ligue } from "@/lib/constants/postes";
import type { Nationalite } from "@/lib/queries/referentiels";
import { statsDuPoste } from "@/lib/charts-config";
import { colonneStat } from "@/lib/rangs";
import { MOIS_CONTRAT, POSTES_CHAMP, STATS_GARDIEN, STATS_JOUEUR } from "@/lib/recherche";

const LIBELLE = "block font-semibold mb-1.5";

// Saisie en millions, URL en euros.
const enMillions = (euros: string | null) => (euros && Number(euros) ? String(Number(euros) / 1e6) : "");
const enEuros = (millions: string) => {
  const n = Number(millions.replace(",", "."));
  return millions.trim() && Number.isFinite(n) ? String(Math.round(n * 1e6)) : "";
};

function Puce({ actif, onClick, children }: { actif: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={actif} onClick={onClick} className="puce">
      {children}
    </button>
  );
}

export function RechercheForm({
  url,
  saison,
  saisons,
  ligues,
  nationalites,
  contrats,
  matchs,
}: {
  url: string;
  saison: string;
  saisons: string[];
  ligues: Ligue[];
  nationalites: Nationalite[];
  contrats: boolean;
  matchs: boolean;
}) {
  const router = useRouter();
  const { t, tf } = useI18n();
  const tr = t.recherche;

  const [champs, setChamps] = useState<Record<string, string>>(() => {
    const p = new URLSearchParams(url);
    return {
      ...Object.fromEntries(p),
      saison,
      valeur_min: enMillions(p.get("valeur_min")),
      valeur_max: enMillions(p.get("valeur_max")),
    };
  });
  const listeInitiale = (cle: string) =>
    (new URLSearchParams(url).get(cle) ?? "").split(",").filter((v) => v && v !== "__none__");
  const [postes, setPostes] = useState(() => listeInitiale("postes").filter((p) => p !== "GK"));
  const [gardiens, setGardiens] = useState(() => listeInitiale("postes").includes("GK"));
  const [selLigues, setSelLigues] = useState(() => listeInitiale("ligues"));
  const [nats, setNats] = useState(() => listeInitiale("nat"));

  const lier = (cle: string) => ({
    id: `r-${cle}`,
    value: champs[cle] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setChamps((c) => ({ ...c, [cle]: e.target.value })),
  });
  const basculer = (liste: string[], v: string) =>
    liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v];

  // Les matchs ne sont collectés que pour la saison en cours.
  const avecForme = matchs && champs.saison === saisons[0];

  function soumettre(e: React.FormEvent) {
    e.preventDefault();
    const p = new URLSearchParams();
    const valeurs: Record<string, string> = {
      ...champs,
      valeur_min: enEuros(champs.valeur_min ?? ""),
      valeur_max: enEuros(champs.valeur_max ?? ""),
      postes: gardiens ? "GK" : postes.join(","),
      ligues: selLigues.join(","),
      nat: nats.join(","),
      page: "",
      demande: "", // la phrase ne correspond plus aux critères
      forme_min: avecForme ? (champs.forme_min ?? "") : "",
    };
    // Un seuil de buts n'a pas de sens pour un gardien, et inversement.
    for (const s of gardiens ? STATS_JOUEUR : STATS_GARDIEN) valeurs[s] = "";
    for (const [cle, v] of Object.entries(valeurs)) if (v.trim()) p.set(cle, v.trim());
    router.push(`/recherche?${p}`, { scroll: false });
  }

  const nombre = { type: "text", inputMode: "decimal", autoComplete: "off", className: "champ" } as const;
  // Les stats des postes choisis d'abord.
  const utiles = postes.flatMap(statsDuPoste).map(colonneStat);
  const stats = gardiens ? STATS_GARDIEN : [...STATS_JOUEUR].sort((a, b) => Number(utiles.includes(b)) - Number(utiles.includes(a)));
  const statsActives = stats.filter((s) => champs[s]).length;

  return (
    <form onSubmit={soumettre} className="flex flex-col gap-5">
      <fieldset>
        <legend className={LIBELLE}>{tr.lookingFor}</legend>
        <div className="flex flex-wrap gap-2">
          <Puce actif={!gardiens} onClick={() => setGardiens(false)}>{tr.fieldPlayers}</Puce>
          <Puce actif={gardiens} onClick={() => setGardiens(true)}>{tr.goalkeepers}</Puce>
        </div>
      </fieldset>

      {!gardiens && (
        <fieldset>
          <legend className={LIBELLE}>{tr.position}</legend>
          <div className="flex flex-wrap gap-2">
            {POSTES_CHAMP.map((p) => (
              <Puce key={p} actif={postes.includes(p)} onClick={() => setPostes((l) => basculer(l, p))}>
                {t.postes.labels[p as keyof typeof t.postes.labels] ?? p}
              </Puce>
            ))}
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor="r-saison" className={LIBELLE}>{t.common.season}</label>
        <select {...lier("saison")} className="champ">
          {saisons.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <Multi
        id="r-ligue"
        libelle={tr.leagues}
        ajouter={tr.addLeague}
        retirer={(name) => tf(tr.remove, { name })}
        options={ligues.map((l) => ({ id: l.ligue_id, nom: l.nom_complet }))}
        choisis={selLigues}
        changer={setSelLigues}
      />
      <Multi
        id="r-nat"
        libelle={tr.nationality}
        ajouter={tr.addCountry}
        retirer={(name) => tf(tr.remove, { name })}
        options={nationalites.map((n) => ({ id: n.nationalite_id, nom: n.nom_fr }))}
        choisis={nats}
        changer={setNats}
      />

      <div>
        <label htmlFor="r-valeur_min" className={LIBELLE}>{tr.value}</label>
        <div className="flex items-center gap-2 text-text-muted">
          <input {...lier("valeur_min")} {...nombre} placeholder="0" aria-label={`${tr.value} ${tr.from}`} />
          {tr.to}
          <input {...lier("valeur_max")} {...nombre} placeholder="10" aria-label={`${tr.value} ${tr.to}`} />
        </div>
        <p className="text-sm text-text-muted mt-1.5">{tr.valueHint}</p>
      </div>
      <div>
        <label htmlFor="r-age_min" className={LIBELLE}>{tr.age}</label>
        <div className="flex items-center gap-2 text-text-muted">
          <input {...lier("age_min")} {...nombre} placeholder="15" aria-label={`${tr.age} ${tr.from}`} />
          {tr.to}
          <input {...lier("age_max")} {...nombre} placeholder="23" aria-label={`${tr.age} ${tr.to}`} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 items-end">
        <div>
          <label htmlFor="r-min_min" className={LIBELLE}>{tr.minutes}</label>
          <input {...lier("min_min")} {...nombre} placeholder="900" />
        </div>
        <div>
          <label htmlFor="r-score_min" className={LIBELLE}>{tr.score}</label>
          <input {...lier("score_min")} {...nombre} placeholder="60" />
        </div>
        <div>
          <label htmlFor="r-taille_min" className={LIBELLE}>{tr.height}</label>
          <input {...lier("taille_min")} {...nombre} placeholder="185" />
        </div>
        <div>
          <label htmlFor="r-pied" className={LIBELLE}>{tr.foot}</label>
          <select {...lier("pied")} className="champ">
            <option value="">{tr.anyFoot}</option>
            <option value="Right">{tr.footRight}</option>
            <option value="Left">{tr.footLeft}</option>
            <option value="Both">{tr.footBoth}</option>
          </select>
        </div>
      </div>

      {avecForme && (
        <div>
          <label htmlFor="r-forme_min" className={LIBELLE}>{tr.formMin}</label>
          <input {...lier("forme_min")} {...nombre} placeholder="7" aria-describedby="r-forme-aide" />
          <p id="r-forme-aide" className="text-sm text-text-muted mt-1.5">{tr.formHint}</p>
        </div>
      )}

      {contrats && (
        <div>
          <label htmlFor="r-contrat" className={LIBELLE}>{t.fiche.contractEnd}</label>
          <select {...lier("contrat")} className="champ">
            <option value="">{tr.anyContract}</option>
            {MOIS_CONTRAT.map((m) => <option key={m} value={m}>{tf(tr.contractWithin, { n: m })}</option>)}
          </select>
        </div>
      )}

      <details open={statsActives > 0} className="border-t border-border pt-4">
        <summary className="font-semibold cursor-pointer min-h-[32px]">
          {tr.stats}
          {statsActives > 0 && ` (${statsActives})`}
        </summary>
        <p className="text-sm text-text-muted mt-1 mb-3">{tr.statsHint}</p>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 items-end">
          {stats.map((s) => (
            <div key={s}>
              <label htmlFor={`r-${s}`} className={LIBELLE}>{tr.statLabels[s]}</label>
              <input {...lier(s)} {...nombre} />
            </div>
          ))}
        </div>
      </details>

      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1">
          <Icon name="search" size={20} />
          {tr.search}
        </button>
        <button
          type="button"
          onClick={() => {
            // Sans changement d'URL, `key` ne remonte pas le formulaire
            setChamps({ saison: saisons[0] ?? "" });
            setPostes([]);
            setGardiens(false);
            setSelLigues([]);
            setNats([]);
            router.push("/recherche", { scroll: false });
          }}
          className="btn text-text-muted hover:text-text"
        >
          {tr.reset}
        </button>
      </div>
    </form>
  );
}

function Multi({
  id,
  libelle,
  ajouter,
  retirer,
  options,
  choisis,
  changer,
}: {
  id: string;
  libelle: string;
  ajouter: string;
  retirer: (nom: string) => string;
  options: { id: string; nom: string }[];
  choisis: string[];
  changer: (liste: string[]) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className={LIBELLE}>{libelle}</label>
      <select id={id} value="" onChange={(e) => changer([...choisis, e.target.value])} className="champ">
        <option value="">{ajouter}</option>
        {options
          .filter((o) => !choisis.includes(o.id))
          .map((o) => (
            <option key={o.id} value={o.id}>{o.nom}</option>
          ))}
      </select>
      {choisis.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {choisis.map((c) => {
            const nom = options.find((o) => o.id === c)?.nom ?? c;
            return (
              <button
                key={c}
                type="button"
                aria-label={retirer(nom)}
                onClick={() => changer(choisis.filter((x) => x !== c))}
                className="critere cursor-pointer"
              >
                {nom} <span aria-hidden>×</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
