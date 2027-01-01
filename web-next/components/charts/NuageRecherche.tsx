"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ReactECharts from "echarts-for-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import { lienFiche } from "@/lib/fiche";
import { formatNumber, formatValeur } from "@/lib/format";
import type { ResultatRecherche } from "@/lib/queries/recherche";
import { MINUTES_FIABLES, MINUTES_FIABLES_GARDIEN, type Stat } from "@/lib/recherche";
import { CHART_COLORS } from "@/lib/theme/chartColors";
import { echapper } from "@/lib/html";

type Axe = Stat | "valeur_marchande";
type Point = { value: [number, number]; j: ResultatRecherche };

const VUES: { x: Axe; y: Axe }[] = [
  { x: "npxg_p90", y: "npgoals_p90" },
  { x: "xag_p90", y: "passes_dec_p90" },
  { x: "duels_sol_pct", y: "duels_aeriens_pct" },
  { x: "recuperations_p90", y: "passes_tiers_p90" },
  { x: "tackles_p90", y: "interceptions_p90" },
];
const VUES_GARDIENS: typeof VUES = [
  { x: "saves_p90", y: "goals_prevented" },
];

// Nombre de joueurs nommés et colorés : les plus hauts sur l'axe vertical.
const MIS_EN_AVANT = 12;

// Un point par joueur . Clic = fiche du joueur.
export function NuageRecherche({
  joueurs,
  saison,
  gardiens,
  premiere,
  minutesMin,
}: {
  joueurs: ResultatRecherche[];
  saison: string;
  gardiens: boolean;
  premiere: Stat; // la stat la plus utile au poste cherché
  minutesMin: number | null;
}) {
  const router = useRouter();
  const { t, tf, locale } = useI18n();
  const { theme } = useTheme();
  const c = CHART_COLORS[theme];
  const vues: typeof VUES = [{ x: "valeur_marchande", y: premiere }, ...(gardiens ? VUES_GARDIENS : VUES)];
  const [choix, setChoix] = useState(0);
  const { x, y } = vues[choix] ?? vues[0];

  const nom = (a: Axe) => (a === "valeur_marchande" ? t.recherche.marketValue : t.recherche.statLabels[a]);
  const valeur = (a: Axe, v: number) => (a === "valeur_marchande" ? formatValeur(v, locale) : formatNumber(v, 2, locale));
  const points: Point[] = joueurs
    .flatMap((j) => (j[x] == null || j[y] == null ? [] : { value: [j[x], j[y]] as [number, number], j }))
    .sort((a, b) => b.value[1] - a.value[1]);
  const axe = (a: Axe, gap: number) => ({
    type: "value",
    name: nom(a),
    nameLocation: "middle",
    nameGap: gap,
    nameTextStyle: { color: c.textMuted, fontSize: 13 },
    scale: a !== "valeur_marchande",
    splitLine: { lineStyle: { color: c.grid } },
    axisLabel: { color: c.textMuted, formatter: (v: number) => valeur(a, v), hideOverlap: true },
  });

  const option = {
    backgroundColor: "transparent",
    grid: { left: 64, right: 24, top: 24, bottom: 52 },
    xAxis: axe(x, 30),
    yAxis: axe(y, 46),
    series: [
      {
        type: "scatter",
        data: points.slice(MIS_EN_AVANT),
        color: c.textMuted,
        symbolSize: 9,
        itemStyle: { opacity: 0.4 },
        cursor: "pointer",
      },
      {
        type: "scatter",
        data: points.slice(0, MIS_EN_AVANT),
        color: c.joueurs[0],
        symbolSize: 13,
        cursor: "pointer",
        label: {
          show: true,
          position: "right",
          distance: 6,
          fontSize: 12,
          fontWeight: 600,
          color: c.text,
          formatter: (p: { data: Point }) => p.data.j.joueur,
        },
        labelLayout: { hideOverlap: true },
      },
    ],
    tooltip: {
      trigger: "item",
      backgroundColor: c.tooltipBg,
      borderColor: c.tooltipBorder,
      textStyle: { color: c.text },
      formatter: ({ data: { j, value } }: { data: Point }) =>
        `<b>${echapper(j.joueur)}</b><br/>${echapper(j.equipes)} · ${j.age} ${t.common.years}<br/>${nom(x)} : ${valeur(x, value[0])}<br/>${nom(y)} : ${valeur(y, value[1])}`,
    },
  };

  return (
    <figure className="bg-card rounded-lg p-3">
      <figcaption className="flex flex-wrap items-center gap-3">
        <select
          className="champ !w-auto font-semibold"
          aria-label={t.recherche.chartChoice}
          value={choix}
          onChange={(e) => setChoix(Number(e.target.value))}
        >
          {vues.map((v, i) => (
            <option key={i} value={i}>{tf(t.recherche.chartAxes, { y: nom(v.y), x: nom(v.x) })}</option>
          ))}
        </select>
        <span className="text-sm text-text-muted">{tf(t.recherche.chartCount, {
            n: points.length,
            min: minutesMin ?? (gardiens ? MINUTES_FIABLES_GARDIEN : MINUTES_FIABLES),
          })}</span>
      </figcaption>
      <ReactECharts
        option={option}
        style={{ height: 480, width: "100%" }}
        notMerge
        onEvents={{ click: (p: { data?: Point }) => p.data && router.push(lienFiche(p.data.j, saison)) }}
      />
    </figure>
  );
}
