"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Background, ReactFlow, type Edge, type Node } from "@xyflow/react";
import { Historique } from "@/components/Historique";
import { StepNode, type StepNodeData } from "@/components/StepNode";
import { StepPanel } from "@/components/StepPanel";
import { formatDuree, jour, jourHeure } from "@/lib/format";
import { EDGES, nomOperation, STEPS, STEPS_BY_KEY, type Operation, type StepKey } from "@/lib/pipelineConfig";
import { corrigerCoupures, passages, verdict, type Run, type Verdict } from "@/lib/suivi";

type Ligue = { ligue: string; joueurs: number; notes: number; actifs: number; saison: string; depuis: string | null };
type Etat = {
  runs: Run[];
  succes: Run[];
  ligues: Ligue[];
  operation: { nom: Operation; debut: number; journal: string; code: number | null } | null;
};

const nodeTypes = { step: StepNode };
// Lire souvent pendant une étape, rarement sinon : Neon s'endort entre-temps.
const [RAPIDE, LENT] = [3_000, 30_000];

const nom = (k?: StepKey) => (k ? STEPS_BY_KEY[k].label : "");

function titreDe(v: Verdict): string {
  switch (v.etat) {
    case "encours": return `Mise à jour en cours : ${nom(v.etape)}`;
    case "ajour": return "Les données sont à jour";
    case "ancien": return "Les données datent un peu";
    case "acharger": return "Une collecte attend d'être chargée";
    case "echec": return `Mise à jour ${v.arretee ? "arrêtée" : "bloquée"} à l'étape ${nom(v.etape)}`;
    case "vide": return "Aucune collecte pour le moment";
  }
}

function detailDe(v: Verdict, maintenant: number): string {
  const suite = v.aVerifier.length > 0 ? ` À voir plus bas : ${v.aVerifier.map(nom).join(", ")}.` : "";
  const date = v.date ? jourHeure(v.date, maintenant) : "";
  switch (v.etat) {
    case "encours": return `Depuis ${formatDuree(maintenant - new Date(v.date!).getTime())}. Tu peux fermer cette page, la mise à jour continue.`;
    case "ajour": return `Dernière collecte ${date}, déjà sur le site.${suite}`;
    case "ancien": return `Dernière collecte ${date}. Le passage automatique n'a pas eu lieu depuis : le PC était peut-être éteint.${suite}`;
    case "acharger": return `Collecte faite ${date}, mais le site ne l'affiche pas encore. Chargement : quelques minutes.${suite}`;
    case "echec": return `Dernière collecte réussie ${date}. Le site garde les données précédentes. Le détail est dans l'historique.`;
    case "vide": return "Lance une première mise à jour.";
  }
}

export default function PagePipeline() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [maintenant, setMaintenant] = useState(0);
  const [erreur, setErreur] = useState("");
  const [choix, setChoix] = useState<StepKey | null>(null);
  const [suite, setSuite] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const journal = useRef<HTMLPreElement>(null);

  const charger = useCallback(async () => {
    try {
      const res = await fetch("/api/etat", { cache: "no-store" });
      if (!res.ok) throw new Error();
      setEtat(await res.json());
      setErreur("");
    } catch {
      setErreur("Impossible de lire la base. Vérifie la connexion Internet et DATABASE_URL dans tools/pipeline-ui/.env.local.");
    }
    setMaintenant(Date.now());
  }, []);

  const runs = useMemo(
    () => corrigerCoupures((etat?.runs ?? []).filter((r) => r.step in STEPS_BY_KEY), maintenant),
    [etat, maintenant]
  );
  const operation = etat?.operation?.code === null ? etat.operation : null;
  const actif = runs.find((r) => r.status === "running");
  const occupe = envoi || operation !== null || actif !== undefined;

  useEffect(() => {
    // Au premier affichage tout de suite, ensuite selon l'activité.
    const lire = () => { if (!document.hidden) void charger(); };
    const premier = setTimeout(lire, 0);
    const minuterie = setInterval(lire, occupe ? RAPIDE : LENT);
    document.addEventListener("visibilitychange", lire);
    return () => {
      clearTimeout(premier);
      clearInterval(minuterie);
      document.removeEventListener("visibilitychange", lire);
    };
  }, [charger, occupe]);

  const texteJournal = etat?.operation?.journal ?? "";
  useEffect(() => {
    if (journal.current) journal.current.scrollTop = journal.current.scrollHeight;
  }, [texteJournal]);

  async function envoyer(methode: "POST" | "DELETE", corps?: object) {
    setEnvoi(true);
    let message = "";
    try {
      const res = await fetch("/api/run", {
        method: methode,
        headers: { "Content-Type": "application/json" },
        body: corps && JSON.stringify(corps),
      });
      if (!res.ok) message = (await res.json()).message;
    } catch {
      message = "L'outil local ne répond pas. Relance npm.cmd run dev.";
    }
    await charger();
    setErreur(message);
    setEnvoi(false);
  }
  const lancer = (op: Operation, options: { toutesSaisons?: boolean; suite?: boolean } = {}) => envoyer("POST", { operation: op, ...options });

  if (!etat) return <main className="cadre"><p className={erreur ? "message" : "titre"}>{erreur || "Lecture de la base…"}</p></main>;

  let v = verdict(runs, etat.succes, maintenant);
  // Entre deux étapes, rien n'est « en cours » dans la base.
  if (operation && v.etat !== "encours") v = { etat: "encours", date: new Date(operation.debut).toISOString(), aVerifier: [] };
  const titre = v.etat === "encours" && !v.etape ? `En cours : ${nomOperation(operation!.nom)}` : titreDe(v);
  const depuis = etat.ligues[0]?.depuis;
  // La collecte est faite : inutile de la reprendre pour finir le travail.
  const aCharger = v.etat === "acharger" || (v.etat === "echec" && v.etape !== "sofascore");

  const nodes: Node<StepNodeData>[] = STEPS.map((step, i) => ({
    id: step.key,
    type: "step",
    position: step.position,
    data: {
      step, maintenant, occupe, numero: i + 1,
      dernier: runs.find((r) => r.step === step.key) ?? etat.succes.find((r) => r.step === step.key),
      choisi: choix === step.key,
      onClick: () => setChoix(choix === step.key ? null : step.key),
      onRun: () => lancer(step.key, { suite }),
      onStop: () => envoyer("DELETE"),
    },
  }));
  const edges: Edge[] = EDGES.map((e) => ({
    id: `${e.source}-${e.target}`,
    ...e,
    ...(STEPS_BY_KEY[e.source].position.y === STEPS_BY_KEY[e.target].position.y
      ? { sourceHandle: "droite", targetHandle: "gauche" }
      : { sourceHandle: "bas", targetHandle: "haut" }),
    animated: actif?.step === e.target,
    style: { stroke: actif?.step === e.target ? "#2450c4" : "#97a1bd", strokeWidth: 2 },
  }));

  return (
    <>
      <header className="bandeau">
        <div className="cadre">
          <p className="marque">RadarPépites, suivi des alimentations</p>
          <div className="verdict">
            <div role="status">
              <h1>{titre}</h1>
              <p>{detailDe(v, maintenant)}</p>
            </div>
            <div className="actions">
              {occupe ? (
                <button type="button" className="btn btn-bandeau" disabled={envoi} onClick={() => envoyer("DELETE")}>Arrêter</button>
              ) : (
                <>
                  {aCharger && (
                    <button type="button" className="btn btn-accent" onClick={() => lancer("charger")}>Charger la collecte</button>
                  )}
                  <button type="button" className={`btn ${aCharger ? "btn-bandeau" : "btn-accent"}`} onClick={() => lancer("maj")}>
                    Tout mettre à jour
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="cadre" style={{ paddingBottom: 60 }}>
        {erreur && <p className="message" role="alert">{erreur}</p>}
        {actif && !operation && (
          <p className="message" style={{ background: "#e3e9fa", color: "var(--texte)" }}>
            Cette mise à jour a été lancée hors de cette page, sans doute par le passage automatique. Le bouton
            « Arrêter » la marque comme arrêtée, sans fermer le programme.
          </p>
        )}

        {etat.operation && (
          <>
            <h2 className="titre">
              {operation ? "Journal en direct" : `Dernier lancement : ${nomOperation(etat.operation.nom)}, ${etat.operation.code === 0 ? "réussi" : "à vérifier"}`}
            </h2>
            <pre ref={journal} className="journal" tabIndex={0}>{texteJournal || "Démarrage…"}</pre>
          </>
        )}

        <h2 className="titre">Les étapes</h2>
        <label className="enchainer">
          <input type="checkbox" checked={suite} onChange={(e) => setSuite(e.target.checked)} />
          Enchaîner les étapes suivantes
        </label>
        <div className="atelier">
          <div className="defile">
            <div className="schema">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                fitView
                fitViewOptions={{ padding: 0.06 }}
                minZoom={0.2}
                nodesDraggable={false}
                nodesConnectable={false}
                nodesFocusable={false}
                edgesFocusable={false}
                elementsSelectable={false}
                zoomOnScroll={false}
                preventScrolling={false}
                proOptions={{ hideAttribution: true }}
              >
                <Background color="#d4daea" gap={22} />
              </ReactFlow>
            </div>
          </div>
          {choix && (
            <StepPanel
              step={STEPS_BY_KEY[choix]}
              runs={runs.filter((r) => r.step === choix)}
              maintenant={maintenant}
              occupe={occupe}
              onRun={(toutesSaisons) => lancer(choix, { toutesSaisons })}
              onClose={() => setChoix(null)}
            />
          )}
        </div>

        <h2 className="titre">Historique du mois</h2>
        <Historique passages={passages(runs)} maintenant={maintenant} />

        {etat.ligues.length > 0 && (
          <>
            <h2 className="titre">Ce que contient la base, saison {etat.ligues[0].saison}</h2>
            <table>
              <thead>
                <tr>
                  <th>Championnat</th>
                  <th>Joueurs</th>
                  <th>Avec un Score</th>
                  {depuis && <th>Ont joué depuis {jour(`${depuis}T12:00:00`, maintenant)}</th>}
                </tr>
              </thead>
              <tbody>
                {etat.ligues.map((l) => (
                  <tr key={l.ligue}>
                    <td>{l.ligue}</td>
                    <td className="nombre">{l.joueurs}</td>
                    <td className="nombre">{l.notes}</td>
                    {depuis && <td className="nombre">{l.actifs}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </main>
    </>
  );
}
