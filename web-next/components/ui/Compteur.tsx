"use client";

import { useLayoutEffect, useRef } from "react";
import { formatNumber } from "@/lib/format";
import { mouvementReduit } from "@/lib/mouvement";

const DUREE = 500;

// Nombre qui défile de l'ancienne à la nouvelle valeur quand elle change
// (autre saison, autre critère). Au premier affichage, la valeur est juste
// tout de suite. Un changement en cours de route repart du nombre affiché.
export function Compteur({ valeur, decimales = 0, locale }: { valeur: number; decimales?: number; locale: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const affichee = useRef(valeur);
  const texte = (v: number) => (decimales > 0 ? formatNumber(v, decimales, locale) : Math.round(v).toLocaleString(locale));

  useLayoutEffect(() => {
    const el = ref.current;
    const depart = affichee.current;
    if (!el || depart === valeur) return;
    let image = 0;
    const ecrire = (v: number) => {
      affichee.current = v;
      el.textContent = texte(v);
    };
    if (mouvementReduit()) {
      ecrire(valeur);
      return;
    }
    const debut = performance.now();
    const avancer = (maintenant: number) => {
      const p = Math.min(Math.max((maintenant - debut) / DUREE, 0), 1);
      ecrire(p === 1 ? valeur : depart + (valeur - depart) * (1 - (1 - p) ** 3));
      if (p < 1) image = requestAnimationFrame(avancer);
    };
    avancer(debut);
    return () => cancelAnimationFrame(image);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- texte ne dépend que de locale et decimales
  }, [valeur, locale, decimales]);

  return <span ref={ref}>{texte(valeur)}</span>;
}
