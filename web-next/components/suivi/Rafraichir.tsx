"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Relit la page pendant une mise à jour, et au retour sur l'onglet. */
export function Rafraichir({ actif }: { actif: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const relire = () => { if (!document.hidden) router.refresh(); };
    document.addEventListener("visibilitychange", relire);
    const minuterie = actif ? setInterval(relire, 20_000) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", relire);
      clearInterval(minuterie);
    };
  }, [actif, router]);
  return null;
}
