"use client";

import ReactECharts from "echarts-for-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import { formatNumber } from "@/lib/format";
import { echapper } from "@/lib/html";
import { CHART_COLORS } from "@/lib/theme/chartColors";

export type PointForme = { jour: string; match: string; note: number; detail: string };

/** Note de chaque match, du plus ancien au plus récent, et la moyenne. */
export function CourbeForme({ points }: { points: PointForme[] }) {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const c = CHART_COLORS[theme];
  const notes = points.map((p) => p.note);
  const moyenne = notes.reduce((s, n) => s + n, 0) / notes.length;
  const note = (v: number) => formatNumber(v, 1, locale);

  const option = {
    backgroundColor: "transparent",
    grid: { top: 28, left: 40, right: 20, bottom: 30 },
    xAxis: {
      type: "category",
      data: points.map((p) => p.jour),
      axisLabel: { color: c.textMuted, fontSize: 13, hideOverlap: true },
      axisLine: { lineStyle: { color: c.grid } },
      axisTick: { show: false },
    },
    yAxis: {
      type: "value",
      min: Math.min(5, Math.floor(Math.min(...notes))),
      max: 10,
      interval: 1,
      axisLabel: { color: c.textMuted },
      splitLine: { lineStyle: { color: c.grid } },
    },
    series: [
      {
        type: "line",
        data: notes,
        lineStyle: { color: c.joueurs[0], width: 3 },
        itemStyle: { color: c.joueurs[0] },
        symbol: "circle",
        symbolSize: 10,
        label: { show: true, position: "top", color: c.text, fontSize: 13, fontWeight: "bold", formatter: (p: { value: number }) => note(p.value) },
        labelLayout: { hideOverlap: true },
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { color: c.textMuted, type: "dashed" },
          label: { show: false },
          data: [{ yAxis: moyenne }],
        },
      },
    ],
    tooltip: {
      trigger: "axis",
      backgroundColor: c.tooltipBg,
      borderColor: c.tooltipBorder,
      textStyle: { color: c.text },
      formatter: ([p]: { dataIndex: number }[]) => {
        const { match, detail, note: n } = points[p.dataIndex];
        return `<b>${echapper(match)}</b><br>${echapper(detail)}<br>${t.matchs.rating} <b>${note(n)}</b>`;
      },
    },
  };

  return (
    <figure>
      <ReactECharts option={option} style={{ height: 250, width: "100%" }} notMerge />
      <figcaption className="text-text-muted">{t.matchs.curveHint.replace("{value}", note(moyenne))}</figcaption>
    </figure>
  );
}
