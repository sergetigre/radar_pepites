"use client";

import { useState, type ComponentProps } from "react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { MesRecherches } from "@/components/recherche/MesRecherches";
import { RechercheForm } from "@/components/recherche/RechercheForm";
import { Icon } from "@/components/ui/Icon";

// Ordinateur : critères toujours visibles à gauche. Mobile : repliés derrière
// un bouton, pour voir les joueurs d'abord.
export function PanneauCriteres({
  nbCriteres,
  ...form
}: ComponentProps<typeof RechercheForm> & { nbCriteres: number }) {
  const { t, tf } = useI18n();
  const [ouvert, setOuvert] = useState(false);
  return (
    <div className="flex flex-col gap-5">
      <MesRecherches url={form.url} />
      <button
        type="button"
        aria-expanded={ouvert}
        onClick={() => setOuvert(!ouvert)}
        className="btn btn-primary lg:!hidden"
      >
        <Icon name="tune" size={22} />
        {nbCriteres ? tf(t.recherche.criteriaCount, { n: nbCriteres }) : t.recherche.criteria}
      </button>
      <div className={ouvert ? "" : "hidden lg:block"}>
        <RechercheForm {...form} />
      </div>
    </div>
  );
}
