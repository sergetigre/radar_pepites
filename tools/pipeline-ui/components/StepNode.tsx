"use client";

import { Handle, Position } from "@xyflow/react";
import { formatDuree, jourHeure } from "@/lib/format";
import type { StepConfig } from "@/lib/pipelineConfig";
import { duree, type Run } from "@/lib/suivi";

export type StepNodeData = {
  step: StepConfig;
  dernier: Run | undefined;
  choisi: boolean;
  maintenant: number;
  onClick: () => void;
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
  const { step, dernier, choisi, maintenant, onClick } = data;
  const etat = dernier?.status ?? "jamais";
  return (
    <button type="button" className="noeud" aria-pressed={choisi} onClick={onClick}>
      {/* Une flèche entre deux étapes de la même ligne part du côté. */}
      <Handle id="haut" type="target" position={Position.Top} style={{ opacity: 0 }} />
      <Handle id="gauche" type="target" position={Position.Left} style={{ opacity: 0 }} />
      <b>{step.label}</b>
      <span className={classeEtat(step.key, etat)}>{nomEtat(step.key, etat)}</span>
      {dernier && (
        <small>
          {dernier.status === "running"
            ? `depuis ${formatDuree(duree(dernier, maintenant))}`
            : `${jourHeure(dernier.started_at, maintenant)}, ${formatDuree(duree(dernier, maintenant))}`}
        </small>
      )}
      <Handle id="bas" type="source" position={Position.Bottom} style={{ opacity: 0 }} />
      <Handle id="droite" type="source" position={Position.Right} style={{ opacity: 0 }} />
    </button>
  );
}
