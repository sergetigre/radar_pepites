"use client";

import { useLayoutEffect, useRef } from "react";
import { mouvementReduit } from "@/lib/mouvement";

// Contenu d'un onglet ou d'une page : le suivant arrive de la droite, le
// précédent de la gauche, y compris avec le bouton Retour du navigateur.
export function Glissement({ position, children, ...props }: { position: number } & React.ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  const precedente = useRef(position);

  useLayoutEffect(() => {
    const depuis = precedente.current;
    precedente.current = position;
    if (depuis === position || !ref.current || mouvementReduit()) return;
    const animation = ref.current.animate(
      [{ opacity: 0, transform: `translateX(${position > depuis ? 48 : -48}px)` }, {}],
      { duration: 280, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" }
    );
    return () => animation.cancel();
  }, [position]);

  return (
    <div ref={ref} {...props}>
      {children}
    </div>
  );
}
