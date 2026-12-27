"use client";

import { Analytics } from "@vercel/analytics/next";

// Pages vues, sans cookie (Vercel Web Analytics). La page privée n'est pas
// comptée, et de l'adresse on ne garde que le joueur consulté.
export function Mesure() {
  return (
    <Analytics
      beforeSend={(e) => {
        const url = new URL(e.url);
        if (url.pathname.startsWith("/suivi")) return null;
        const joueur = url.searchParams.get("joueur_id");
        url.search = joueur ? `?joueur_id=${joueur}` : "";
        return { ...e, url: url.toString() };
      }}
    />
  );
}
