"use client";

import { useState, useSyncExternalStore } from "react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { Icon } from "@/components/ui/Icon";
import { abonnerListe, ajouter, lireListe, listeBrute, modifierListe, retirer } from "@/lib/liste";

// Ajoute le joueur à « Ma liste », ou l'en retire. `compact` : étoile seule.
export function BoutonSuivre({
  joueur,
  compact = false,
}: {
  joueur: { id: number; nom: string; saison: string; score: number | null; valeur: number | null };
  compact?: boolean;
}) {
  const { t, tf } = useI18n();
  const brut = useSyncExternalStore(abonnerListe, listeBrute, () => "");
  const suivi = lireListe(brut).some((s) => s.id === joueur.id);
  const [bloque, setBloque] = useState(false);
  const libelle = bloque ? t.liste.blocked : suivi ? t.liste.following : t.liste.follow;

  function basculer() {
    const { id, saison, score, valeur } = joueur;
    setBloque(!modifierListe(
      suivi ? retirer(id) : ajouter([{ id, saison, score, valeur, note: "", ajoute: new Date().toISOString().slice(0, 10) }])
    ));
  }

  return (
    <button
      type="button"
      aria-pressed={suivi}
      aria-label={compact ? tf(t.liste.followName, { name: joueur.nom }) : undefined}
      title={compact ? libelle : undefined}
      onClick={basculer}
      className={
        compact
          ? `appui shrink-0 grid place-items-center w-[38px] h-[38px] rounded-md cursor-pointer hover:bg-overlay ${suivi ? "text-primary" : "text-text-muted"}`
          : "btn btn-hero"
      }
    >
      <Icon name="star" size={22} className={suivi ? "icone-pleine" : undefined} color={suivi && !compact ? "var(--color-accent)" : undefined} />
      {!compact && libelle}
    </button>
  );
}
