"use client";

import ReactECharts from "echarts-for-react";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/components/i18n/I18nProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import { CHART_COLORS } from "@/lib/theme/chartColors";

export type ProgressionRow = { saison_courte: string } & Record<string, number | boolean | string | null>;
export type Metric = { col: string; label: string };

// Une série par statistique, en courbe ou en barres.
export function GraphiqueProgression({ data, metrics, type }: { data: ProgressionRow[]; metrics: Metric[]; type: "line" | "bar" }) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const c = CHART_COLORS[theme];
  const palette = [...c.joueurs, ...(theme === "dark" ? ["#4CC38A", "#E58BC1", "#5CC8D0"] : ["#8A6A00", "#9C2F78", "#5A6072"])];
  // Le score va de 0 à 100, les autres stats dépassent rarement 5.
  const decimales = metrics.every((m) => m.col === "score_pepite_corrige") ? 0 : 2;

  const option = {
    backgroundColor: "transparent",
    legend: { bottom: 0, show: metrics.length > 1, textStyle: { color: c.text, fontSize: 13 } },
    grid: { top: 30, left: 50, right: 24, bottom: metrics.length > 1 ? 64 : 34 },
    xAxis: {
      type: "category",
      data: data.map((d) => d.saison_courte),
      axisLabel: { color: c.textMuted, fontSize: 13 },
      axisLine: { lineStyle: { color: c.grid } },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: c.textMuted, formatter: (v: number) => formatNumber(v, decimales, locale) },
      splitLine: { lineStyle: { color: c.grid } },
    },
    series: metrics.map((m, i) => {
      const color = palette[i % palette.length];
      return {
        name: m.label,
        type,
        data: data.map((d) => (typeof d[m.col] === "number" ? (d[m.col] as number) : null)),
        lineStyle: { color, width: 3 },
        itemStyle: { color },
        symbolSize: 9,
        label: {
          show: true,
          position: "top",
          color,
          fontSize: 13,
          fontWeight: "bold",
          formatter: (p: { value: number | null }) => (p.value == null ? "" : formatNumber(p.value, decimales, locale)),
        },
        labelLayout: { hideOverlap: true },
      };
    }),
    tooltip: {
      trigger: "axis",
      backgroundColor: c.tooltipBg,
      borderColor: c.tooltipBorder,
      textStyle: { color: c.text },
      valueFormatter: (v: unknown) => (typeof v === "number" ? formatNumber(v, decimales, locale) : "—"),
    },
  };

  return <ReactECharts option={option} style={{ height: 380, width: "100%" }} notMerge />;
}
