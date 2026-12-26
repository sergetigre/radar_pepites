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
    text: "#EEF1FA",
    textMuted: "#A4AEC8",
    grid: "#29334F",
    tooltipBg: "#131A2E",
    tooltipBorder: "#4D5A7D",
    cardBg: "transparent",
    faint: "rgba(255,255,255,0.35)",
    faintArea: "rgba(255,255,255,0.02)",
    joueurs: ["#86A6FF", "#F0935C", "#F2C14E"],
  },
  light: {
    text: "#0E1530",
    textMuted: "#4A5470",
    grid: "#D4DAEA",
    tooltipBg: "#FFFFFF",
    tooltipBorder: "#97A1BD",
    cardBg: "transparent",
    faint: "rgba(14,21,48,0.4)",
    faintArea: "rgba(14,21,48,0.03)",
    joueurs: ["#2450C4", "#B04C17", "#0F7A55"],
  },
};
