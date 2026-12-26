"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/components/i18n/I18nProvider";
import { Icon } from "@/components/ui/Icon";
import { lienFiche } from "@/lib/fiche";
import type { ClubTrouve, JoueurTrouve } from "@/lib/queries/search";

type Trouve = JoueurTrouve | ClubTrouve;
const lien = (x: Trouve) => ("club" in x ? `/club?id=${x.equipe_id}` : lienFiche(x));

// Recherche de l'en-tête : joueurs ET gardiens, par nom ou par club.
// Clavier : flèches pour choisir, Entrée pour ouvrir, Échap pour fermer.
export function RechercheGlobale() {
  const router = useRouter();
  const { t } = useI18n();
  const [terme, setTerme] = useState("");
  const [trouves, setTrouves] = useState<Trouve[] | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [choix, setChoix] = useState(0);
  const boite = useRef<HTMLDivElement>(null);
  const idListe = useId();

  useEffect(() => {
    const q = terme.trim();
    if (q.length < 2) return;
    // L'abandon évite qu'une réponse ancienne écrase la plus récente.
    const controle = new AbortController();
    const minuteur = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/tous?q=${encodeURIComponent(q)}`, { signal: controle.signal });
        if (!res.ok) return;
        setTrouves(await res.json());
        setChoix(0);
        setOuvert(true);
      } catch {
        // requête abandonnée ou réseau coupé : on garde la liste affichée
      }
    }, 250);
    return () => {
      clearTimeout(minuteur);
      controle.abort();
    };
  }, [terme]);

  useEffect(() => {
    const dehors = (e: MouseEvent) => {
      if (!boite.current?.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("mousedown", dehors);
    return () => document.removeEventListener("mousedown", dehors);
  }, []);

  const liste = terme.trim().length < 2 ? null : trouves;
  const visible = ouvert && liste !== null;

  function ouvrir(j: Trouve) {
    setOuvert(false);
    setTerme("");
    router.push(lien(j));
  }

  return (
    <div ref={boite} className="relative">
      <div className="flex items-center gap-2 bg-card text-text-muted rounded-md px-3 min-h-[44px]">
        <Icon name="search" size={22} />
        <input
          type="search"
          role="combobox"
          aria-label={t.nav.search}
          aria-expanded={visible}
          aria-controls={idListe}
          aria-activedescendant={visible && liste.length ? `${idListe}-${choix}` : undefined}
          autoComplete="off"
          placeholder={t.nav.search}
          value={terme}
          onChange={(e) => setTerme(e.target.value)}
          onFocus={() => setOuvert(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOuvert(false);
            if (!visible || liste.length === 0) return;
            if (e.key === "Enter") ouvrir(liste[choix]);
            else if (e.key === "ArrowDown") setChoix((choix + 1) % liste.length);
            else if (e.key === "ArrowUp") setChoix((choix - 1 + liste.length) % liste.length);
            else return;
            e.preventDefault();
          }}
          className="flex-1 min-w-0 bg-transparent text-text outline-offset-4"
        />
      </div>
      {visible && (
        <ul
          id={idListe}
          role="listbox"
          aria-label={t.nav.search}
          className="absolute z-50 mt-1 w-full max-h-80 overflow-y-auto bg-card text-text border border-border rounded-md shadow-lg"
        >
          {liste.length === 0 && <li className="px-4 py-3 text-text-muted">{t.nav.noResult}</li>}
          {liste.map((j, i) => (
            <li
              key={"club" in j ? `club-${j.equipe_id}` : j.joueur_id}
              id={`${idListe}-${i}`}
              role="option"
              aria-selected={i === choix}
              onMouseEnter={() => setChoix(i)}
              onClick={() => ouvrir(j)}
              className={`px-4 py-2 cursor-pointer ${i === choix ? "bg-overlay" : ""}`}
            >
              <span className="font-semibold">{"club" in j ? j.club : j.joueur}</span>
              <span className="block text-sm text-text-muted">
                {"club" in j
                  ? `${t.club.label} · ${j.ligue}`
                  : `${j.equipe} · ${t.postes.labels[j.poste_id as keyof typeof t.postes.labels] ?? j.poste_id}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
