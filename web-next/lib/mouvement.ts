// Réglage « réduire les animations » du système (navigateur uniquement).
export const mouvementReduit = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
