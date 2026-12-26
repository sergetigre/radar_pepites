"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  abonnerChangement,
  lireRecherchesBrutes,
  listerRecherches,
  restaurerRecherche,
  signalerChangement,
  supprimerRecherche,
  type RechercheEnregistree,
} from "@/lib/recherche";

const DELAI_ANNULATION = 7000;

// Recherches enregistrées dans ce navigateur (aucun compte).
export function MesRecherches({ url }: { url: string }) {
  const { t, tf } = useI18n();
  const tr = t.recherche;
  // Le texte brut sert d'instantané : une chaîne identique ne relance pas le
  // rendu. Rien au rendu serveur, qui n'a pas accès au navigateur.
  const brut = useSyncExternalStore(abonnerChangement, lireRecherchesBrutes, () => "");
  const liste = listerRecherches({ getItem: () => brut || null });
  const [retiree, setRetiree] = useState<{ recherche: RechercheEnregistree; position: number } | null>(null);
  useEffect(() => {
    if (!retiree) return;
    const minuteur = setTimeout(() => setRetiree(null), DELAI_ANNULATION);
    return () => clearTimeout(minuteur);
  }, [retiree]);
  if (liste.length === 0 && !retiree) return null;

  const modifier = (action: () => void) => {
    try {
      action();
    } catch {
      return false; // stockage bloqué : rien à changer
    }
    signalerChangement();
    return true;
  };
  // La recherche retirée garde sa place, avec « Annuler », le temps du délai.
  const lignes = liste.map((recherche) => ({ recherche, enAttente: false }));
  if (retiree && !liste.some((r) => r.nom === retiree.recherche.nom)) {
    lignes.splice(retiree.position, 0, { recherche: retiree.recherche, enAttente: true });
  }

  const courante = new URLSearchParams(url);
  courante.delete("page");

  return (
    <section aria-label={tr.saved}>
      <h2 className="font-semibold mb-1.5" title={tr.savedHint}>{tr.saved}</h2>
      <ul className="flex flex-wrap gap-2">
        {lignes.map(({ recherche: r, enAttente }) =>
          enAttente ? (
            <li key={`${r.nom}-retiree`} className="apparait puce gap-2 border-dashed !bg-transparent">
              <span role="status" className="text-text-muted">{tf(tr.removed, { name: r.nom })}</span>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  if (!retiree) return;
                  if (modifier(() => restaurerRecherche(window.localStorage, r, retiree.position))) setRetiree(null);
                }}
                className="font-bold text-primary underline cursor-pointer min-h-[38px]"
              >
                {tr.undo}
              </button>
            </li>
          ) : (
            <li key={r.nom} className="apparait flex">
              <Link
                href={`/recherche?${r.url}`}
                className="puce rounded-r-none"
                aria-current={r.url === courante.toString() ? "true" : undefined}
              >
                {r.nom}
              </Link>
              <button
                type="button"
                aria-label={tf(tr.remove, { name: r.nom })}
                onClick={() => {
                  const position = liste.findIndex((x) => x.nom === r.nom);
                  if (modifier(() => supprimerRecherche(window.localStorage, r.nom))) setRetiree({ recherche: r, position });
                }}
                className="puce rounded-l-none border-l-0 !px-2.5"
              >
                ×
              </button>
            </li>
          )
        )}
      </ul>
    </section>
  );
}
