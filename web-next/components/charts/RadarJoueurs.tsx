"use client";

import ReactECharts from "echarts-for-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import { CHART_COLORS } from "@/lib/theme/chartColors";
import { echapper } from "@/lib/html";

export type JoueurRadar = { nom: string; row: Record<string, unknown> };

// Rangs sur 100, de un à trois joueurs superposés. Seul sur le radar, un
// joueur est comparé à la moyenne de son poste (50, en pointillés). Au-delà,
// chaque joueur a aussi son propre trait (plein, tirets, points).
export function RadarJoueurs({
  axes,
  labels,
  joueurs,
}: {
  axes: string[];
  labels: Record<string, string>;
  joueurs: JoueurRadar[];
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const c = CHART_COLORS[theme];
  const noms = axes.map((a) => labels[a] ?? a);

  const traces = joueurs.map((j, i) => ({
    name: j.nom,
    value: axes.map((a) => Math.round(Number(j.row[a] ?? 0))),
    lineStyle: { color: c.joueurs[i], width: 3, type: (["solid", "dashed", "dotted"] as const)[i] },
    areaStyle: { color: c.joueurs[i], opacity: joueurs.length === 1 ? 0.25 : 0.12 },
    itemStyle: { color: c.joueurs[i] },
  }));
  const moyenne = {
    name: t.radar.average,
    value: axes.map(() => 50),
    symbol: "none",
    lineStyle: { color: c.faint, type: "dashed" as const, width: 1.5 },
    areaStyle: { color: c.faintArea },
    itemStyle: { color: c.faint },
  };

  const option = {
    backgroundColor: "transparent",
    legend: { bottom: 0, textStyle: { color: c.text, fontSize: 13 } },
    radar: {
      indicator: noms.map((name) => ({ name, max: 100 })),
      radius: "62%",
      center: ["50%", "47%"],
      splitNumber: 4,
      axisName: { color: c.text, fontSize: 13 },
      splitLine: { lineStyle: { color: c.grid } },
      splitArea: { show: false },
      axisLine: { lineStyle: { color: c.grid } },
    },
    series: [{ type: "radar", data: joueurs.length === 1 ? [moyenne, ...traces] : traces }],
    tooltip: {
      trigger: "item",
      backgroundColor: c.tooltipBg,
      borderColor: c.tooltipBorder,
      textStyle: { color: c.text },
      formatter: (p: { name: string; value: number[] }) =>
        `<b>${echapper(p.name)}</b><br/>${noms.map((n, i) => `${n} : ${p.value[i]}`).join("<br/>")}`,
    },
  };

  // Sur mobile, le nom des axes serait coupé au bord.
  const surDeuxLignes = (n: string) => (n.length > 13 ? n.replace(/ (?=\S*$)|(?=\/90$)/, "\n") : n);
  const mobile = { query: { maxWidth: 420 }, option: { radar: { radius: "50%", axisName: { fontSize: 11, formatter: surDeuxLignes } } } };

  return <ReactECharts option={{ baseOption: option, media: [mobile, { option: { radar: { radius: "62%", axisName: { fontSize: 13, formatter: (n: string) => n } } } }] }} style={{ height: 440, width: "100%" }} notMerge />;
}
