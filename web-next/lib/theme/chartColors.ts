import type { Theme } from "./theme";

// ECharts prend des couleurs JS brutes (pas de CSS custom properties dans
// le canvas) — contrairement au reste du site, chaque composant graphique
// doit donc choisir sa palette explicitement selon le thème courant
// (useTheme()), d'où cette table miroir des variables de globals.css.
export type ChartColors = {
  text: string;
  textMuted: string;
  grid: string;
  tooltipBg: string;
  tooltipBorder: string;
  cardBg: string;
  faint: string;
  faintArea: string;
  // Couleurs des joueurs dans l'ordre : fiche ou joueur A, B puis C.
  joueurs: [string, string, string];
};

export const CHART_COLORS: Record<Theme, ChartColors> = {
  dark: {
    text: "#EEF5F0",
    textMuted: "#A3B8AD",
    grid: "#2A3D33",
    tooltipBg: "#13221B",
    tooltipBorder: "#4F665A",
    cardBg: "transparent",
    faint: "rgba(255,255,255,0.35)",
    faintArea: "rgba(255,255,255,0.02)",
    joueurs: ["#4CC38A", "#F0935C", "#8FB4F5"],
  },
  light: {
    text: "#10201A",
    textMuted: "#4B5D54",
    grid: "#CBD8D0",
    tooltipBg: "#FFFFFF",
    tooltipBorder: "#D5DDD6",
    cardBg: "transparent",
    faint: "rgba(16,32,26,0.4)",
    faintArea: "rgba(16,32,26,0.03)",
    joueurs: ["#157A50", "#B04C17", "#3457A8"],
  },
};
