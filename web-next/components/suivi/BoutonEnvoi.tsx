"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Bouton d'un formulaire, bloqué le temps de l'envoi. `nom` remplace le texte
 *  quand le bouton n'est qu'une icône. */
export function BoutonEnvoi({ operation, nom, className, disabled, children }: {
  operation?: string; nom?: string; className: string; disabled?: boolean; children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name="operation" value={operation} title={nom} aria-label={nom} disabled={disabled || pending} className={className}>
      {children}
    </button>
  );
}
