"use client";

import { useLayoutEffect, useRef } from "react";
import { mouvementReduit } from "@/lib/mouvement";

const REGLAGE = { duration: 400, easing: "cubic-bezier(0.3, 0.9, 0.3, 1)" };

// Quand l'ordre des lignes change (tri, critère), chacune glisse de son
// ancienne place à la nouvelle. Les lignes portent un `data-id`.
export function ListeAnimee({
  comme: Balise,
  ordre,
  children,
  className,
}: {
  comme: "tbody" | "ul";
  /** Identifiants dans l'ordre affiché. */
  ordre: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const places = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const avant = places.current;
    const lignes = [...(ref.current?.children ?? [])] as HTMLElement[];
    // offsetTop ignore les animations en cours : ce sont les places finales.
    places.current = new Map(lignes.map((l) => [l.dataset.id ?? "", l.offsetTop]));
    // Aucune ligne en commun : autre page ou autre recherche, rien à suivre.
    if (mouvementReduit() || !lignes.some((l) => avant.has(l.dataset.id ?? ""))) return;

    const animations = lignes.flatMap((l) => {
      const ancienne = avant.get(l.dataset.id ?? "");
      if (ancienne === l.offsetTop) return [];
      if (ancienne === undefined) return [l.animate([{ opacity: 0 }, {}], REGLAGE)];
      // Fond opaque pendant le trajet : deux lignes qui se croisent restent lisibles.
      const fond = Balise === "tbody" ? { backgroundColor: "var(--color-card)" } : {};
      return [l.animate([{ ...fond, transform: `translateY(${ancienne - l.offsetTop}px)` }, { ...fond, transform: "none" }], REGLAGE)];
    });
    return () => animations.forEach((a) => a.cancel());
  }, [ordre, Balise]);

  return (
    <Balise ref={ref as React.RefObject<never>} className={className}>
      {children}
    </Balise>
  );
}
