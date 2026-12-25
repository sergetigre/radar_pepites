"use client";

import { useState } from "react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { Icon } from "@/components/ui/Icon";
import { enregistrerRecherche, signalerChangement } from "@/lib/recherche";

// Actions sur la recherche affichée : enregistrer, partager, exporter.
export function ActionsRecherche({ url, vide }: { url: string; vide: boolean }) {
  const { t } = useI18n();
  const tr = t.recherche;
  const [saisie, setSaisie] = useState(false);
  const [nom, setNom] = useState("");
  const [message, setMessage] = useState("");

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    const propre = nom.trim();
    if (!propre) return;
    try {
      enregistrerRecherche(window.localStorage, propre, new URLSearchParams(url));
      signalerChangement();
      setNom("");
      setSaisie(false);
      setMessage(tr.savedDone);
    } catch {
      setMessage(tr.saveError);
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

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2.5">
        {saisie ? (
          <form onSubmit={enregistrer} className="flex gap-2">
            <input
              autoFocus
              value={nom}
              maxLength={40}
              onChange={(e) => setNom(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setSaisie(false)}
              placeholder={tr.saveName}
              aria-label={tr.saveName}
              className="champ champ-hero !w-[190px]"
            />
            <button type="submit" className="btn btn-accent">{tr.save}</button>
          </form>
        ) : (
          <button type="button" className="btn btn-accent" onClick={() => setSaisie(true)}>{tr.saveSearch}</button>
        )}
        <button type="button" className="btn btn-hero" onClick={copier}>
          <Icon name="link" size={20} />
          {tr.copyLink}
        </button>
        {!vide && (
          <a href={`/api/recherche/csv?${url}`} download className="btn btn-hero">
            <Icon name="download" size={20} />
            {tr.exportCsv}
          </a>
        )}
      </div>
      <p role="status" className="text-hero-muted text-sm empty:hidden">{message}</p>
    </div>
  );
}
