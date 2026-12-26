import { STEPS_BY_KEY, type StepKey } from "@/lib/pipelineConfig";

// Tout ce que la page déduit de public.pipeline_runs, sans rien lire ailleurs.

export type Run = {
  run_id: number;
  step: StepKey;
  status: "running" | "success" | "failed" | "stopped";
  started_at: string;
  finished_at: string | null;
  error: string | null;
};

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
// Une étape « en cours » depuis plus longtemps a été coupée (PC éteint).
const DUREE_MAX = 4 * HEURE;
// Entre deux étapes d'une même mise à jour, il se passe quelques secondes.
const PAUSE_MAX = 10 * MINUTE;
// La mise à jour est quotidienne et peut durer plus d'une heure.
const FRAICHEUR_MAX = 26 * HEURE;

const ms = (d: string) => new Date(d).getTime();
export const duree = (r: Run, maintenant: number) => (r.finished_at ? ms(r.finished_at) : maintenant) - ms(r.started_at);

/** Une étape coupée net reste « en cours » dans la base : la dire arrêtée. */
export function corrigerCoupures(runs: Run[], maintenant: number): Run[] {
  return runs.map((r) =>
    r.status === "running" && maintenant - ms(r.started_at) > DUREE_MAX
      ? { ...r, status: "stopped", finished_at: r.started_at, error: "Étape coupée avant la fin (PC éteint ou fenêtre fermée)." }
      : r
  );
}

export type Bilan = "encours" | "reussi" | "partiel" | "echec" | "arrete";
export type Passage = { debut: string; fin: string | null; runs: Run[]; bilan: Bilan };

function bilanDe(runs: Run[]): Bilan {
  if (runs.some((r) => r.status === "running")) return "encours";
  if (runs.some((r) => r.status === "failed" && STEPS_BY_KEY[r.step].essentielle)) return "echec";
  if (runs.some((r) => r.status === "stopped")) return "arrete";
  return runs.some((r) => r.status === "failed") ? "partiel" : "reussi";
}

/** Regroupe les étapes qui se suivent, le passage le plus récent d'abord. */
export function passages(runs: Run[]): Passage[] {
  const groupes: Run[][] = [];
  for (const r of [...runs].sort((a, b) => ms(a.started_at) - ms(b.started_at))) {
    const dernier = groupes.at(-1);
    const precedent = dernier?.at(-1);
    const suite =
      dernier && precedent &&
      ms(r.started_at) - ms(precedent.finished_at ?? precedent.started_at) <= PAUSE_MAX &&
      !dernier.some((x) => x.step === r.step);
    if (suite) dernier.push(r);
    else groupes.push([r]);
  }
  return groupes.reverse().map((g) => ({
    debut: g[0].started_at,
    fin: g.at(-1)!.finished_at,
    runs: g,
    bilan: bilanDe(g),
  }));
}

export type Verdict = {
  etat: "encours" | "ajour" | "acharger" | "ancien" | "echec" | "vide";
  etape?: StepKey; // en cours ou en échec
  arretee?: boolean; // étape arrêtée à la main, et non en échec
  date?: string; // collecte affichée sur le site, ou début de l'étape en cours
  aVerifier: StepKey[]; // échecs qui n'empêchent pas la mise à jour
};

/** L'état des données en une phrase. `succes` : dernier passage réussi de chaque étape. */
export function verdict(runs: Run[], succes: Run[], maintenant: number): Verdict {
  const tries = [...runs].sort((a, b) => ms(b.started_at) - ms(a.started_at));
  const dernier = (k: StepKey) => tries.find((r) => r.step === k);
  const reussi = (k: StepKey) => succes.find((r) => r.step === k);
  const aVerifier = (Object.keys(STEPS_BY_KEY) as StepKey[]).filter(
    (k) => !STEPS_BY_KEY[k].essentielle && dernier(k)?.status === "failed"
  );

  const actif = tries.find((r) => r.status === "running");
  if (actif) return { etat: "encours", etape: actif.step, date: actif.started_at, aVerifier };

  const collecte = reussi("sofascore");
  if (!collecte) return { etat: "vide", aVerifier };
  const date = collecte.finished_at ?? collecte.started_at;

  const enEchec = (["sofascore", "silver", "public", "score"] as const).find((k) => {
    const d = dernier(k);
    return d !== undefined && d.status !== "success";
  });
  if (enEchec) return { etat: "echec", etape: enEchec, arretee: dernier(enEchec)?.status === "stopped", date, aVerifier };

  // Les données n'arrivent sur le site qu'une fois passées par les trois
  // étapes, dans l'ordre et après la collecte.
  let avant = ms(date);
  for (const k of ["silver", "public", "score"] as const) {
    const r = reussi(k);
    if (!r || ms(r.started_at) < avant) return { etat: "acharger", date, aVerifier };
    avant = ms(r.started_at);
  }
  return { etat: maintenant - ms(date) > FRAICHEUR_MAX ? "ancien" : "ajour", date, aVerifier };
}

/** Ce qu'une erreur veut dire et quoi faire, quand on la reconnaît. */
export function expliquer(erreur: string | null): string | null {
  if (!erreur) return null;
  const cas: [RegExp, string][] = [
    [/étape coupée/i, "Le PC s'est éteint ou la fenêtre a été fermée. Relance la mise à jour."],
    [/arrêté.* manuellement/i, "Tu as arrêté cette étape."],
    [/plus de [\d.]+ min/i, "L'étape était bloquée et a été arrêtée. Le prochain passage réessaiera."],
    [/captcha|cloudflare|just a moment|\b403\b|\b429\b/i, "Le site source a refusé la collecte. Attends quelques heures avant de réessayer."],
    [/ModuleNotFoundError|No module named/i, "Il manque une bibliothèque Python : lance pip install -r requirements.txt."],
    [/OperationalError|could not connect|connection refused|timeout expired|DATABASE_URL/i, "La base Neon n'a pas répondu, ou son adresse est fausse dans config/.env."],
    [/chrome|webdriver|browser/i, "Le navigateur de collecte ne s'est pas ouvert ou s'est fermé. Vérifie que Chrome est à jour."],
  ];
  return cas.find(([motif]) => motif.test(erreur))?.[1] ?? null;
}
