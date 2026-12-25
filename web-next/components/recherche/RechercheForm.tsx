"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { useI18n } from "@/components/i18n/I18nProvider";
import type { Ligue } from "@/lib/constants/postes";
import type { Nationalite } from "@/lib/queries/referentiels";
import { POSTES_RECHERCHE, STATS } from "@/lib/recherche";

const CHAMP = "w-full bg-bg border border-border rounded-lg px-2.5 py-1.5 text-sm text-text";
const LIBELLE = "block text-[0.75rem] font-semibold text-text-nav mb-1";

// Saisie en millions, URL en euros.
const enMillions = (euros: string | null) => (euros && Number(euros) ? String(Number(euros) / 1e6) : "");
const enEuros = (millions: string) => {
  const n = Number(millions.replace(",", "."));
  return millions.trim() && Number.isFinite(n) ? String(Math.round(n * 1e6)) : "";
};

function Puce({ actif, onClick, children }: { actif: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={actif}
      onClick={onClick}
      className={`text-xs rounded-lg border px-2.5 py-1.5 transition-colors ${
        actif
          ? "bg-primary border-primary text-black font-semibold"
          : "border-border text-text-nav hover:border-primary"
      }`}
    >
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
}: {
  url: string;
  saison: string;
  saisons: string[];
  ligues: Ligue[];
  nationalites: Nationalite[];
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
  const [postes, setPostes] = useState(() => listeInitiale("postes"));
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

  function soumettre(e: React.FormEvent) {
    e.preventDefault();
    const p = new URLSearchParams();
    const valeurs: Record<string, string> = {
      ...champs,
      valeur_min: enEuros(champs.valeur_min ?? ""),
      valeur_max: enEuros(champs.valeur_max ?? ""),
      postes: postes.join(","),
      ligues: selLigues.join(","),
      nat: nats.join(","),
      page: "",
    };
    for (const [cle, v] of Object.entries(valeurs)) if (v.trim()) p.set(cle, v.trim());
    router.push(`/recherche?${p}`, { scroll: false });
  }

  const nombre = { type: "text", inputMode: "decimal", autoComplete: "off", className: CHAMP } as const;
  const statsActives = STATS.filter((s) => champs[s]).length;

  return (
    <form onSubmit={soumettre} className="bg-card border border-border rounded-xl p-4 md:p-5 mb-6">
      <fieldset className="mb-4">
        <legend className={LIBELLE}>
          {tr.position} <span className="font-normal text-text-muted">· {tr.allPositions}</span>
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {POSTES_RECHERCHE.filter((p) => p !== "DM").map((p) => (
            <Puce key={p} actif={postes.includes(p)} onClick={() => setPostes((l) => basculer(l, p))}>
              {t.postes.labels[p as keyof typeof t.postes.labels] ?? p}
            </Puce>
          ))}
        </div>
      </fieldset>

      <fieldset className="mb-4">
        <legend className={LIBELLE}>
          {tr.leagues} <span className="font-normal text-text-muted">· {tr.allLeagues}</span>
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {ligues.map((l) => (
            <Puce
              key={l.ligue_id}
              actif={selLigues.includes(l.ligue_id)}
              onClick={() => setSelLigues((s) => basculer(s, l.ligue_id))}
            >
              {l.nom_complet}
            </Puce>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-3 mb-1">
        <div>
          <label htmlFor="r-saison" className={LIBELLE}>{t.common.season}</label>
          <select {...lier("saison")} className={CHAMP}>
            {saisons.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="r-age_min" className={LIBELLE}>{tr.age}</label>
          <div className="flex items-center gap-1.5 text-xs text-text-muted">
            <input {...lier("age_min")} {...nombre} placeholder="15" aria-label={`${tr.age} ${tr.from}`} />
            {tr.to}
            <input {...lier("age_max")} {...nombre} placeholder="23" aria-label={`${tr.age} ${tr.to}`} />
          </div>
        </div>
        <div className="col-span-2">
          <label htmlFor="r-valeur_min" className={LIBELLE}>{tr.value}</label>
          <div className="flex items-center gap-1.5 text-xs text-text-muted">
            <input {...lier("valeur_min")} {...nombre} placeholder="0" aria-label={`${tr.value} ${tr.from}`} />
            {tr.to}
            <input {...lier("valeur_max")} {...nombre} placeholder="10" aria-label={`${tr.value} ${tr.to}`} />
          </div>
          <p className="text-[0.7rem] text-text-muted mt-1">{tr.valueHint}</p>
        </div>
        <div>
          <label htmlFor="r-score_min" className={LIBELLE}>{tr.score}</label>
          <input {...lier("score_min")} {...nombre} placeholder="60" />
        </div>
        <div>
          <label htmlFor="r-min_min" className={LIBELLE}>{tr.minutes}</label>
          <input {...lier("min_min")} {...nombre} placeholder="900" />
        </div>
        <div>
          <label htmlFor="r-taille_min" className={LIBELLE}>{tr.height}</label>
          <input {...lier("taille_min")} {...nombre} placeholder="185" />
        </div>
        <div>
          <label htmlFor="r-pied" className={LIBELLE}>{tr.foot}</label>
          <select {...lier("pied")} className={CHAMP}>
            <option value="">{tr.anyFoot}</option>
            <option value="Right">{tr.footRight}</option>
            <option value="Left">{tr.footLeft}</option>
            <option value="Both">{tr.footBoth}</option>
          </select>
        </div>
        <div className="col-span-2 md:col-span-4">
          <label htmlFor="r-nat" className={LIBELLE}>{tr.nationality}</label>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              id="r-nat"
              value=""
              onChange={(e) => setNats((l) => [...l, e.target.value])}
              className={`${CHAMP} max-w-[220px]`}
            >
              <option value="">{tr.addCountry}</option>
              {nationalites
                .filter((n) => !nats.includes(n.nationalite_id))
                .map((n) => (
                  <option key={n.nationalite_id} value={n.nationalite_id}>{n.nom_fr}</option>
                ))}
            </select>
            {nats.map((id) => {
              const nom = nationalites.find((n) => n.nationalite_id === id)?.nom_fr ?? id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={tf(tr.remove, { name: nom })}
                  onClick={() => setNats((l) => l.filter((x) => x !== id))}
                  className="text-xs rounded-lg bg-primary text-black font-semibold px-2.5 py-1.5"
                >
                  {nom} ✕
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <details className="filters-details mt-4 border-t border-border pt-3" open={statsActives > 0}>
        <summary className="flex items-center gap-1 text-[0.8rem] font-semibold text-text-nav cursor-pointer">
          <span className="material-icons-outlined text-[18px] chevron" aria-hidden>expand_more</span>
          {tr.stats}
          {statsActives > 0 && <span className="stat-counter">{statsActives}</span>}
        </summary>
        <p className="text-[0.7rem] text-text-muted mt-2 mb-3">{tr.statsHint}</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-3">
          {STATS.map((s) => (
            <div key={s}>
              <label htmlFor={`r-${s}`} className={LIBELLE}>{tr.statLabels[s]}</label>
              <input {...lier(s)} {...nombre} />
            </div>
          ))}
        </div>
      </details>

      <div className="flex gap-2 mt-5">
        <button
          type="submit"
          className="flex items-center gap-1.5 bg-primary text-black font-bold text-sm rounded-lg px-5 py-2 hover:bg-primary-light transition-colors"
        >
          <Icon name="search" size={18} color="#000" />
          {tr.search}
        </button>
        <button
          type="button"
          onClick={() => {
            // Sans changement d'URL, `key` ne remonte pas le formulaire
            setChamps({ saison: saisons[0] ?? "" });
            setPostes([]);
            setSelLigues([]);
            setNats([]);
            router.push("/recherche", { scroll: false });
          }}
          className="text-sm text-text-muted rounded-lg px-3 py-2 hover:text-text"
        >
          {tr.reset}
        </button>
      </div>
    </form>
  );
}
