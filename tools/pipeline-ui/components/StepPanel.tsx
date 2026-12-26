"use client";

import { classeEtat, nomEtat } from "@/components/StepNode";
import { formatDuree, jourHeure } from "@/lib/format";
import { STAGE_LABELS, type StepConfig } from "@/lib/pipelineConfig";
import { duree, expliquer, type Run } from "@/lib/suivi";

export function StepPanel({
  step, runs, maintenant, occupe, onRun, onClose,
}: {
  step: StepConfig;
  runs: Run[]; // de cette étape, le plus récent d'abord
  maintenant: number;
  occupe: boolean;
  onRun: (toutesSaisons: boolean) => void;
  onClose: () => void;
}) {
  const dernier = runs[0];
  const aide = dernier?.status === "failed" ? expliquer(dernier.error) : null;
  return (
    <aside className="panneau" aria-label={step.label}>
      <header>
        <div>
          <p className="discret">{STAGE_LABELS[step.stage]}</p>
          <h3>{step.label}</h3>
        </div>
        <button type="button" className="fermer" onClick={onClose} aria-label="Fermer">×</button>
      </header>
      <div>
        <p>{step.description}</p>
        {aide && <p style={{ marginTop: 8 }}><b>{aide}</b></p>}
        <button type="button" className="btn btn-bleu" style={{ marginTop: 14 }} disabled={occupe} onClick={() => onRun(false)}>
          Lancer seulement cette étape
        </button>
        {step.toutesSaisons && (
          <button type="button" className="lien" style={{ display: "block", marginTop: 8 }} disabled={occupe} onClick={() => onRun(true)}>
            Reprendre toutes les saisons (long)
          </button>
        )}
      </div>
      <ul>
        {runs.length === 0 && <li>Aucun passage ces 30 derniers jours.</li>}
        {runs.slice(0, 8).map((r) => (
          <li key={r.run_id}>
            <span>{jourHeure(r.started_at, maintenant)}, {formatDuree(duree(r, maintenant))}</span>
            <span className={classeEtat(r.step, r.status)}>{nomEtat(r.step, r.status)}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
