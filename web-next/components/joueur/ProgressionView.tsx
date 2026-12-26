"use client";

import { useState } from "react";
import { GraphiqueProgression, type Metric, type ProgressionRow } from "@/components/charts/GraphiqueProgression";
import { Score } from "@/components/ui/Score";
import { LegendeTeinte, ValeurTeintee } from "@/components/ui/ValeurTeintee";
import { formatNumber } from "@/lib/format";
import { lireRang } from "@/lib/rangs";
import { useI18n } from "@/components/i18n/I18nProvider";

// highlight : stats de performance, teintées selon le rang au poste. Minutes et
// matchs restent neutres.
type ColDef = { col: string; label: string; highlight?: boolean };

const SCORE = "score_pepite_corrige";

export function ProgressionView({
  data,
  metrics,
  tableCols,
  fbrefNotice = false,
}: {
  data: ProgressionRow[];
  metrics: Metric[];
  tableCols: ColDef[];
  fbrefNotice?: boolean;
}) {
  const { t, locale } = useI18n();
  const saisons = data.map((d) => d.saison_courte);
  const [masquees, setMasquees] = useState<string[]>([]);
  const [choisies, setChoisies] = useState<string[]>([SCORE]);
  const [type, setType] = useState<"line" | "bar">("line");

  const lignes = data.filter((d) => !masquees.includes(d.saison_courte));
  const basculer = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);

  // Le score (0 à 100) écraserait les autres stats sur le même graphique : le
  // choisir retire les autres, et inversement.
  function choisir(col: string) {
    if (col === SCORE) return setChoisies([SCORE]);
    setChoisies((l) => {
      const suite = basculer(l.filter((c) => c !== SCORE), col);
      return suite.length ? suite : [SCORE];
    });
  }

  return (
    <div>
      <h2 className="titre mb-4">{t.progression.title}</h2>
      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label={t.progression.metrics}>
        {metrics.map((m) => (
          <button key={m.col} type="button" className="puce" aria-pressed={choisies.includes(m.col)} onClick={() => choisir(m.col)}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-3 mb-2">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t.progression.seasonsToShow}>
          <span className="text-text-muted">{t.progression.seasonsToShow}</span>
          {saisons.map((s) => (
            <button key={s} type="button" className="puce" aria-pressed={!masquees.includes(s)} onClick={() => setMasquees((l) => basculer(l, s))}>
              {s}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2" role="group" aria-label={t.progression.visualizationType}>
          <button type="button" className="puce" aria-pressed={type === "line"} onClick={() => setType("line")}>{t.progression.curve}</button>
          <button type="button" className="puce" aria-pressed={type === "bar"} onClick={() => setType("bar")}>{t.progression.groupedBars}</button>
        </div>
      </div>

      {lignes.length === 0 ? (
        <p className="mt-6">{t.progression.selectAtLeastOneSeason}</p>
      ) : (
        <>
          <GraphiqueProgression data={lignes} metrics={metrics.filter((m) => choisies.includes(m.col))} type={type} />
          <h3 className="sous-titre mt-7 mb-3">{t.progression.detailBySeason}</h3>
          {fbrefNotice && !lignes.some((d) => d.has_fbref_data) && (
            <p className="text-text-muted mb-3">{t.progression.fbrefNotice}</p>
          )}
          <LegendeTeinte t={t} />
          <div className="relative overflow-x-auto">
            <table className="tableau tabular-nums">
              <thead>
                <tr>{tableCols.map((c) => <th scope="col" key={c.col} className="whitespace-nowrap">{c.label}</th>)}</tr>
              </thead>
              <tbody>
                {[...lignes].reverse().map((row) => (
                  <tr key={row.saison_courte}>
                    {tableCols.map((c) => {
                      const v = row[c.col];
                      if (c.col === SCORE) return <td key={c.col}><Score valeur={v as number | null} /></td>;
                      return (
                        <td key={c.col} className="whitespace-nowrap">
                          {typeof v !== "number" ? (
                            (v ?? "—")
                          ) : c.highlight ? (
                            <ValeurTeintee rang={lireRang(row, c.col)} t={t}>{formatNumber(v, 2, locale)}</ValeurTeintee>
                          ) : (
                            v.toLocaleString(locale)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
