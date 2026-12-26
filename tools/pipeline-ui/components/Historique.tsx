"use client";

import { useState } from "react";
import { classeEtat, nomEtat } from "@/components/StepNode";
import { formatDuree, jourHeure } from "@/lib/format";
import { STEPS_BY_KEY } from "@/lib/pipelineConfig";
import { duree, expliquer, type Bilan, type Passage, type Run } from "@/lib/suivi";

const BILANS: Record<Bilan, string> = {
  encours: "En cours",
  reussi: "Réussi",
  partiel: "Réussi en partie",
  echec: "Échec",
  arrete: "Arrêté",
};
const PREMIERS = 10;

function resume(p: Passage): string {
  const rates = p.runs.filter((r) => r.status === "failed").map((r) => STEPS_BY_KEY[r.step].label);
  if (rates.length > 0) return `À voir : ${rates.join(", ")}`;
  return p.runs.length === 1 ? STEPS_BY_KEY[p.runs[0].step].label : `${p.runs.length} étapes`;
}

function Etape({ run, maintenant }: { run: Run; maintenant: number }) {
  const [journal, setJournal] = useState<string | null>(null);
  const aide = expliquer(run.error);
  // Le contrôle écrit déjà des phrases ; pour le reste, la dernière ligne dit
  // en général ce qui a cassé.
  const detail = run.step === "controle" ? run.error : run.error?.trim().split("\n").at(-1);

  async function basculer() {
    if (journal !== null) return setJournal(null);
    try {
      const res = await fetch(`/api/journal?run=${run.run_id}`);
      const { journal: texte } = await res.json();
      setJournal(texte || "Cette étape n'a rien écrit.");
    } catch {
      setJournal("Journal illisible pour le moment.");
    }
  }

  return (
    <li>
      <b>{STEPS_BY_KEY[run.step].label}</b>
      <span className={classeEtat(run.step, run.status)}>{nomEtat(run.step, run.status)}</span>
      <span className="discret nombre">{formatDuree(duree(run, maintenant))}</span>
      <div className="erreur">
        {aide && <p>{aide}</p>}
        {!aide && detail && <p>{detail}</p>}
        {run.status !== "running" && (
          <button type="button" className="lien" aria-expanded={journal !== null} onClick={basculer}>
            {journal === null ? "Voir le journal" : "Fermer le journal"}
          </button>
        )}
      </div>
      {journal !== null && <pre className="journal">{journal}</pre>}
    </li>
  );
}

export function Historique({ passages, maintenant }: { passages: Passage[]; maintenant: number }) {
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [tout, setTout] = useState(false);
  if (passages.length === 0) return <p>Aucune mise à jour ces 30 derniers jours.</p>;
  return (
    <>
      <ol>
        {passages.slice(0, tout ? undefined : PREMIERS).map((p) => {
          const deplie = ouvert === p.debut;
          return (
            <li key={p.debut} className="passage">
              <button type="button" aria-expanded={deplie} onClick={() => setOuvert(deplie ? null : p.debut)}>
                <span className={`etat etat-${p.bilan}`}>{BILANS[p.bilan]}</span>
                <b>{jourHeure(p.debut, maintenant)}</b>
                <span className="nombre">{formatDuree((p.fin ? new Date(p.fin).getTime() : maintenant) - new Date(p.debut).getTime())}</span>
                <span>
                  <span className="frise" aria-hidden>
                    {p.runs.map((r) => <span key={r.run_id} className={r.step === "controle" && r.status === "failed" ? "partiel" : r.status} style={{ flexGrow: duree(r, maintenant) }} />)}
                  </span>
                  <small className="discret">{resume(p)}</small>
                </span>
                <span className="fleche" aria-hidden>▸</span>
              </button>
              {deplie && (
                <ul className="etapes">
                  {p.runs.map((r) => <Etape key={r.run_id} run={r} maintenant={maintenant} />)}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
      {!tout && passages.length > PREMIERS && (
        <button type="button" className="lien" onClick={() => setTout(true)}>Voir les {passages.length} passages du mois</button>
      )}
    </>
  );
}
