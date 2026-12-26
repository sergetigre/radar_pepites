"use client";

import { Handle, Position } from "@xyflow/react";
import { formatDuree, jourHeure } from "@/lib/format";
import type { StepConfig } from "@/lib/pipelineConfig";
import { duree, type Run } from "@/lib/suivi";

export type StepNodeData = {
  step: StepConfig;
  numero: number;
  dernier: Run | undefined;
  choisi: boolean;
  maintenant: number;
  occupe: boolean; // une opération tourne déjà
  onClick: () => void;
  onRun: () => void;
  onStop: () => void;
};

export const ETATS = {
  success: "Réussi",
  failed: "Échec",
  running: "En cours",
  stopped: "Arrêté",
  jamais: "Jamais lancé",
} as const;

/** Libellé de l'état d'une étape. Le contrôle n'échoue pas : il signale. */
export const nomEtat = (step: string, etat: keyof typeof ETATS) =>
  step === "controle" && etat === "failed" ? "À vérifier" : ETATS[etat];
export const classeEtat = (step: string, etat: keyof typeof ETATS) =>
  `etat etat-${step === "controle" && etat === "failed" ? "partiel" : etat}`;

export function StepNode({ data }: { data: StepNodeData }) {
  const { step, dernier, choisi, maintenant, occupe, onClick, onRun, onStop } = data;
  const etat = dernier?.status ?? "jamais";
  return (
    <div className="noeud" data-choisi={choisi}>
      {/* Une flèche entre deux étapes de la même ligne part du côté. */}
      <Handle id="haut" type="target" position={Position.Top} style={{ opacity: 0 }} />
      <Handle id="gauche" type="target" position={Position.Left} style={{ opacity: 0 }} />
      <button type="button" className="noeud-detail" aria-expanded={choisi} onClick={onClick}>
        <b>{data.numero}. {step.label}</b>
        <span className={classeEtat(step.key, etat)}>{nomEtat(step.key, etat)}</span>
        {dernier && (
          <small>
            {dernier.status === "running"
              ? `depuis ${formatDuree(duree(dernier, maintenant))}`
              : `${jourHeure(dernier.started_at, maintenant)}, ${formatDuree(duree(dernier, maintenant))}`}
          </small>
        )}
      </button>
      {etat === "running" ? (
        <button type="button" className="lecture arret" title="Arrêter" aria-label={`Arrêter ${step.label}`} onClick={onStop}>
          <svg viewBox="0 0 16 16" aria-hidden><rect x="3" y="3" width="10" height="10" rx="1.5" /></svg>
        </button>
      ) : (
        <button
          type="button"
          className="lecture"
          title={occupe ? "Une étape tourne déjà" : `Lancer ${step.label}`}
          aria-label={`Lancer ${step.label}`}
          disabled={occupe}
          onClick={onRun}
        >
          <svg viewBox="0 0 16 16" aria-hidden><path d="M4 2.5v11l9.5-5.5z" /></svg>
        </button>
      )}
      <Handle id="bas" type="source" position={Position.Bottom} style={{ opacity: 0 }} />
      <Handle id="droite" type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
}
