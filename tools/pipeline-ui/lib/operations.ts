import { spawn, type ChildProcess } from "child_process";
import path from "path";
import type { Operation } from "@/lib/pipelineConfig";

// Programme Python résolu explicitement plutôt que la commande "python" nue :
// sur certaines installs Windows, spawn("python") depuis Node atterrit sur le
// raccourci du Microsoft Store, qui plante sans rien écrire (0xC0000005).
// PYTHON_BIN dans .env.local permet de pointer vers le vrai interpréteur.
const PYTHON_BIN = process.env.PYTHON_BIN || "python";
const RACINE = path.resolve(process.cwd(), "..", "..");
const WINDOWS = process.platform === "win32";
const JOURNAL_MAX = 20_000;

type EnCours = {
  operation: Operation;
  debut: number;
  journal: string;
  code: number | null; // null tant que le programme tourne
  child: ChildProcess;
  fini: Promise<void>;
};

// Gardé sur globalThis : `next dev` recharge les modules à chaque
// modification, et on perdrait le programme lancé.
const global = globalThis as unknown as { operation?: EnCours };

export const operationEnCours = () => (global.operation?.code === null ? global.operation : undefined);
export const derniereOperation = () => global.operation;

export type Options = { toutesSaisons?: boolean; suite?: boolean };

function commande(operation: Operation, { toutesSaisons, suite }: Options): string[] {
  const cli = path.join("tools", "run_step_cli.py");
  if (operation === "maj") return [path.join("tools", "maj_quotidienne.py")];
  if (operation === "charger") return [cli, "silver", "public", "score"];
  if (suite) return [path.join("tools", "maj_quotidienne.py"), "--depuis", operation];
  if (operation === "controle") return [path.join("tools", "controle_donnees.py")];
  return toutesSaisons ? [cli, operation] : [cli, "--saison-en-cours", operation];
}

/** Lance le programme et rend la main : il continue si la page est fermée. */
export function lancer(operation: Operation, options: Options) {
  const child = spawn(PYTHON_BIN, commande(operation, options), {
    cwd: RACINE,
    // Sans quoi le journal n'arrive qu'à la fin.
    env: { ...process.env, PYTHONUNBUFFERED: "1" },
    // Hors Windows, un groupe à part permet d'arrêter aussi ses enfants.
    detached: !WINDOWS,
  });
  const enCours: EnCours = {
    operation, debut: Date.now(), journal: "", code: null, child,
    fini: new Promise((resolve) => {
      const terminer = (code: number, message = "") => {
        ajouter(message);
        enCours.code = code;
        resolve();
      };
      // exit et non close : un navigateur laissé ouvert garde la sortie ouverte.
      child.on("exit", (code) => terminer(code ?? 1));
      child.on("error", (e) => terminer(1, `\nPython ne s'est pas lancé : ${e.message}\n`));
    }),
  };
  function ajouter(texte: string) {
    enCours.journal = (enCours.journal + texte).slice(-JOURNAL_MAX);
  }
  for (const sortie of [child.stdout, child.stderr]) sortie.setEncoding("utf8").on("data", ajouter);
  global.operation = enCours;
}

/** Arrête le programme et tout ce qu'il a lancé, navigateur compris. */
export async function arreter(): Promise<boolean> {
  const op = operationEnCours();
  if (!op?.child.pid) return false;
  if (WINDOWS) spawn("taskkill", ["/pid", String(op.child.pid), "/T", "/F"]).on("error", () => op.child.kill());
  else process.kill(-op.child.pid, "SIGKILL");
  await Promise.race([op.fini, new Promise((r) => setTimeout(r, 10_000))]);
  return op.code !== null;
}
