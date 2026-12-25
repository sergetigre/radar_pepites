"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useI18n } from "@/components/i18n/I18nProvider";
import { Icon } from "@/components/ui/Icon";
import {
  enregistrerRecherche,
  listerRecherches,
  supprimerRecherche,
  type RechercheEnregistree,
} from "@/lib/recherche";

const sansAbonnement = () => () => {};

// Y accéder peut lever une exception si le navigateur bloque le stockage.
function lireListe(): RechercheEnregistree[] {
  try {
    return listerRecherches(window.localStorage);
  } catch {
    return [];
  }
}

export function RecherchesEnregistrees({ url }: { url: string }) {
  const { t, tf } = useI18n();
  const tr = t.recherche;
  // Rien au rendu serveur (pas de localStorage), la vraie liste ensuite.
  const auNavigateur = useSyncExternalStore(sansAbonnement, () => true, () => false);
  const [modifiee, setListe] = useState<RechercheEnregistree[] | null>(null);
  const liste = modifiee ?? (auNavigateur ? lireListe() : []);
  const [nom, setNom] = useState("");
  const [message, setMessage] = useState("");

  function modifier(action: () => RechercheEnregistree[]) {
    try {
      setListe(action());
      setMessage("");
      return true;
    } catch {
      setMessage(tr.saveError);
      return false;
    }
  }

  async function copier() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage(tr.copied);
    } catch {
      setMessage(tr.copyError);
    }
  }

  if (!url && liste.length === 0) return null;

  return (
    <section className="mb-4 text-sm" aria-label={tr.saved}>
      {liste.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          <span className="text-text-muted text-xs mr-1" title={tr.savedHint}>{tr.saved}</span>
          {liste.map((r) => (
            <span key={r.nom} className="flex items-center bg-card border border-border rounded-lg text-xs">
              <Link href={`/recherche?${r.url}`} className="pl-2.5 py-1.5 hover:text-primary">{r.nom}</Link>
              <button
                type="button"
                aria-label={tf(tr.remove, { name: r.nom })}
                onClick={() => modifier(() => supprimerRecherche(window.localStorage, r.nom))}
                className="px-2 py-1.5 text-text-muted hover:text-danger"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
      {url && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const propre = nom.trim();
            if (propre && modifier(() => enregistrerRecherche(window.localStorage, propre, new URLSearchParams(url))))
              setNom("");
          }}
        >
          <input
            value={nom}
            maxLength={40}
            onChange={(e) => setNom(e.target.value)}
            placeholder={tr.saveName}
            aria-label={tr.saveName}
            title={tr.savedHint}
            className="bg-card border border-border rounded-lg px-2.5 py-1.5 text-xs text-text w-[180px]"
          />
          <button type="submit" className="text-xs border border-primary text-primary rounded-lg px-3 py-1.5 hover:bg-primary hover:text-black transition-colors">
            {tr.save}
          </button>
          <button type="button" onClick={copier} className="flex items-center gap-1 text-xs text-text-muted hover:text-text px-2 py-1.5">
            <Icon name="link" size={16} color="currentColor" />
            {tr.copyLink}
          </button>
        </form>
      )}
      <p role="status" className="text-xs text-text-muted mt-1 empty:hidden">{message}</p>
    </section>
  );
}
