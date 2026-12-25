"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  abonnerChangement,
  lireRecherchesBrutes,
  listerRecherches,
  signalerChangement,
  supprimerRecherche,
} from "@/lib/recherche";

// Recherches enregistrées dans ce navigateur (aucun compte).
export function MesRecherches({ url }: { url: string }) {
  const { t, tf } = useI18n();
  const tr = t.recherche;
  // Le texte brut sert d'instantané : une chaîne identique ne relance pas le
  // rendu. Rien au rendu serveur, qui n'a pas accès au navigateur.
  const brut = useSyncExternalStore(abonnerChangement, lireRecherchesBrutes, () => "");
  const liste = listerRecherches({ getItem: () => brut || null });
  if (liste.length === 0) return null;

  const courante = new URLSearchParams(url);
  courante.delete("page");

  return (
    <section aria-label={tr.saved}>
      <h2 className="font-semibold mb-1.5" title={tr.savedHint}>{tr.saved}</h2>
      <ul className="flex flex-wrap gap-2">
        {liste.map((r) => (
          <li key={r.nom} className="flex">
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
                try {
                  supprimerRecherche(window.localStorage, r.nom);
                } catch {
                  return; // stockage bloqué : rien à retirer
                }
                signalerChangement();
              }}
              className="puce rounded-l-none border-l-0 !px-2.5"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
