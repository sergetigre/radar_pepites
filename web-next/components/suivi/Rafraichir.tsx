"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Relit la page toutes les `secondes` pendant une mise à jour, et au retour sur l'onglet. */
export function Rafraichir({ secondes }: { secondes: number | null }) {
  const router = useRouter();
  useEffect(() => {
    const relire = () => { if (!document.hidden) router.refresh(); };
    document.addEventListener("visibilitychange", relire);
    const minuterie = secondes ? setInterval(relire, secondes * 1000) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", relire);
      clearInterval(minuterie);
    };
  }, [secondes, router]);
  return null;
}
