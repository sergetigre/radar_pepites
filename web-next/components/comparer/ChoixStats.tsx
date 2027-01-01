"use client";

import { useState } from "react";
import { RadarJoueurs, type JoueurRadar } from "@/components/charts/RadarJoueurs";
import { useI18n } from "@/components/i18n/I18nProvider";
import { ALL_STATS_COMPARE, ALL_STATS_COMPARE_KEYS } from "@/lib/charts-config";

const TOUTES = ALL_STATS_COMPARE_KEYS.flatMap((k) => ALL_STATS_COMPARE[k]);
const MIN = 4;
const MAX = 8;
const COULEURS = ["var(--color-primary)", "var(--color-versus)"];

/** Barres face à face : premier joueur à gauche, second à droite. */
function FaceAFace({ axes, joueurs, labels }: { axes: string[]; joueurs: JoueurRadar[]; labels: Record<string, string> }) {
  return (
    <ul>
      {axes.map((axe) => {
        const [a, b] = joueurs.map((j) => (typeof j.row[axe] === "number" ? Math.round(j.row[axe]) : null));
        const nombre = (v: number | null, autre: number | null, i: number) => (
          <b
            className={`text-lg tabular-nums ${i === 0 ? "text-right" : ""}`}
            style={{ color: v !== null && autre !== null && v > autre ? COULEURS[i] : "var(--color-text-muted)" }}
          >
            {v ?? "—"}
          </b>
        );
        const barre = (v: number | null, i: number) => (
          <span aria-hidden className={`flex h-[18px] rounded-[3px] bg-track ${i === 0 ? "justify-end" : ""}`}>
            <span className="block h-full rounded-[3px]" style={{ width: `${v ?? 0}%`, background: COULEURS[i] }} />
          </span>
        );
        return (
          <li key={axe} className="grid grid-cols-[30px_minmax(0,1fr)_minmax(84px,130px)_minmax(0,1fr)_30px] gap-2.5 items-center border-t border-border py-2.5">
            {nombre(a, b, 0)}
            {barre(a, 0)}
            <span className="text-center font-semibold leading-tight">{labels[axe]}</span>
            {barre(b, 1)}
            {nombre(b, a, 1)}
          </li>
        );
      })}
    </ul>
  );
}

// Radar superposé et barres. `axes` : stats montrées d'abord. Sauf si elles
// sont `fixes` (gardiens), l'utilisateur en choisit de 4 à 8.
export function ChoixStats({ joueurs, axes: initiaux, fixes }: { joueurs: JoueurRadar[]; axes: string[]; fixes: boolean }) {
  const { t, tf } = useI18n();
  const labels: Record<string, string> = t.metrics;
  // Une stat inconnue chez un des joueurs serait tracée à zéro : on l'écarte.
  const connues = (fixes ? initiaux : TOUTES).filter((a) => joueurs.every((j) => typeof j.row[a] === "number"));
  const [choix, setChoix] = useState<string[] | null>(null);
  const depart = initiaux.filter((a) => connues.includes(a));
  const axes = choix ? connues.filter((a) => choix.includes(a)) : depart.length >= MIN ? depart : connues.slice(0, MAX);

  if (connues.length < 3) return <p className="text-lg">{t.common.insufficientData}</p>;

  return (
    <div>
      {!fixes && (
        <details className="mb-4">
          <summary className="font-semibold cursor-pointer min-h-[32px]">
            {t.comparison.chooseStats} ({axes.length}/{Math.min(MAX, connues.length)})
          </summary>
          <div className="flex flex-wrap gap-2 mt-3">
            {connues.map((a) => {
              const actif = axes.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  className="puce disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-pressed={actif}
                  disabled={actif ? axes.length <= MIN : axes.length >= MAX}
                  onClick={() => setChoix(actif ? axes.filter((x) => x !== a) : [...axes, a])}
                >
                  {labels[a]}
                </button>
              );
            })}
          </div>
          <p className="text-sm text-text-muted mt-2">{tf(t.comparison.selectStats, { min: MIN, max: MAX })}</p>
        </details>
      )}
      <div className={joueurs.length === 2 ? "grid lg:grid-cols-2 gap-x-12 gap-y-4 items-center" : "max-w-[760px] mx-auto"}>
        <RadarJoueurs axes={axes} labels={labels} joueurs={joueurs} />
        {joueurs.length === 2 && <FaceAFace axes={axes} joueurs={joueurs} labels={labels} />}
      </div>
    </div>
  );
}
