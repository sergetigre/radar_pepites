"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { ajouter, modifierListe } from "@/lib/liste";
import type { JoueurListe } from "@/lib/queries/liste";

// Copie une liste reçue par lien dans la liste de ce navigateur.
export function GarderListe({ joueurs }: { joueurs: JoueurListe[] }) {
  const router = useRouter();
  const { t } = useI18n();
  const [bloque, setBloque] = useState(false);

  function garder() {
    const ajoute = new Date().toISOString().slice(0, 10);
    const suivis = joueurs.map((j) => ({
      id: j.joueur_id, note: "", ajoute, saison: j.saison_id, score: j.score, valeur: j.valeur_marchande,
    }));
    if (modifierListe(ajouter(suivis))) router.push("/ma-liste");
    else setBloque(true);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={garder} className="btn btn-accent">{t.liste.keep}</button>
      {bloque && <span role="alert">{t.liste.blocked}</span>}
    </div>
  );
}
