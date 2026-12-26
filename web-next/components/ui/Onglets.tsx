"use client";

import { useLayoutEffect, useRef } from "react";
import { mouvementReduit } from "@/lib/mouvement";

// Fait glisser le fond de l'onglet actif depuis l'onglet précédent. Le fond est
// le ::before de `.onglet[aria-current]` (globals.css) : sans JavaScript,
// l'onglet actif reste donc correctement affiché.
export function Onglets({ actif, children, ...props }: { actif: string } & React.ComponentProps<"nav">) {
  const ref = useRef<HTMLElement>(null);
  const precedent = useRef<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(".onglet[aria-current]");
    const avant = precedent.current;
    precedent.current = el ? { left: el.offsetLeft, width: el.offsetWidth } : null;
    if (!el || !avant || !avant.width || mouvementReduit()) return;
    const animation = el.animate(
      [
        { transform: `translateX(${avant.left - el.offsetLeft}px)`, width: `${avant.width}px` },
        { transform: "none", width: `${el.offsetWidth}px` },
      ],
      { pseudoElement: "::before", duration: 280, easing: "cubic-bezier(0.3, 0.9, 0.3, 1)" }
    );
    return () => animation.cancel();
  }, [actif]);

  return (
    <nav ref={ref} {...props}>
      {children}
    </nav>
  );
}
