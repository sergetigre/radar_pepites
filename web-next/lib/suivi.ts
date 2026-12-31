// Suivi des mises à jour. Les journaux et les erreurs restent dans la version
// locale (tools/pipeline-ui) : mêmes règles de calcul que son lib/suivi.ts, même
// schéma que son lib/pipelineConfig.ts.
// Dans l'ordre de la mise à jour : CHAINE dans tools/pipeline_shared.py.
export const ETAPES = [
  "sofascore", "fbref", "effectifs", "profils", "matchs", "avancees",
  "silver", "public", "score",
  "controle", "images", "gold_views",
] as const;
export type Etape = (typeof ETAPES)[number];

// Ce que la page peut demander au PC. tools/ecouter_site.py a sa propre liste.
// « depuis:silver » : cette étape et toutes les suivantes.
export type Operation = "maj" | "charger" | Etape | `depuis:${Etape}`;
const SEULES = ["maj", "charger", ...ETAPES] as const;
export const lireOperation = (v: unknown, suite: boolean): Operation | null => {
  const o = SEULES.find((x) => x === v);
  if (!o) return null;
  return suite && o !== "maj" && o !== "charger" ? `depuis:${o}` : o;
};
export const premiereEtape = (o: Operation) => o.replace("depuis:", "") as "maj" | "charger" | Etape;

export type Demande = {
  operation: Operation;
  statut: "attente" | "encours" | "reussie" | "echec" | "arretee" | "expiree";
  arret: boolean;
  demandee: number;
};

/** Place de chaque étape : colonne (en largeurs de case) et ligne. */
export const PLACES: Record<Etape, [number, number]> = {
  sofascore: [0, 0], fbref: [1, 0], effectifs: [2, 0], profils: [3, 0], matchs: [4, 0],
  avancees: [0, 1], silver: [1, 1], public: [2, 1], score: [3, 1],
  controle: [1, 2], images: [2, 2], gold_views: [3, 2],
};
export const LIENS = ETAPES.slice(1).map((e, i): [Etape, Etape] => [ETAPES[i], e]);

export type Statut = "running" | "success" | "failed" | "stopped";

/** Dates en millisecondes. */
export type Run = { id: number; etape: Etape; statut: Statut; debut: number; fin: number | null };

// Sans elles, le site ne reçoit pas les nouvelles données.
const ESSENTIELLES = ["sofascore", "silver", "public", "score"] as const;
const essentielle = (e: Etape) => (ESSENTIELLES as readonly string[]).includes(e);

const MINUTE = 60_000;
const DUREE_MAX = 240 * MINUTE; // « en cours » depuis plus longtemps : étape coupée
const PAUSE_MAX = 10 * MINUTE; // entre deux étapes d'une même mise à jour
const FRAICHEUR_MAX = 26 * 60 * MINUTE;

export const corrigerCoupures = (runs: Run[], maintenant: number): Run[] =>
  runs.map((r) =>
    r.statut === "running" && maintenant - r.debut > DUREE_MAX ? { ...r, statut: "stopped", fin: r.debut } : r
  );

export type Bilan = "running" | "success" | "partial" | "failed" | "stopped";
export type Passage = { debut: number; fin: number | null; runs: Run[]; bilan: Bilan };

function bilanDe(runs: Run[]): Bilan {
  if (runs.some((r) => r.statut === "running")) return "running";
  if (runs.some((r) => r.statut === "failed" && essentielle(r.etape))) return "failed";
  if (runs.some((r) => r.statut === "stopped")) return "stopped";
  return runs.some((r) => r.statut === "failed") ? "partial" : "success";
}

/** Regroupe les étapes qui se suivent, le passage le plus récent d'abord. */
export function passages(runs: Run[]): Passage[] {
  const groupes: Run[][] = [];
  for (const r of [...runs].sort((a, b) => a.debut - b.debut)) {
    const dernier = groupes.at(-1);
    const precedent = dernier?.at(-1);
    const suite =
      dernier && precedent &&
      r.debut - (precedent.fin ?? precedent.debut) <= PAUSE_MAX &&
      !dernier.some((x) => x.etape === r.etape);
    if (suite) dernier.push(r);
    else groupes.push([r]);
  }
  return groupes.reverse().map((g) => ({ debut: g[0].debut, fin: g.at(-1)!.fin, runs: g, bilan: bilanDe(g) }));
}

export type Verdict = { etat: "running" | "fresh" | "pending" | "old" | "blocked" | "empty"; etape?: Etape; date?: number };

/** L'état des données. `succes` : dernier passage réussi de chaque étape. */
export function verdict(runs: Run[], succes: Run[], maintenant: number): Verdict {
  const tries = [...runs].sort((a, b) => b.debut - a.debut);
  const reussi = (e: Etape) => succes.find((r) => r.etape === e);

  const actif = tries.find((r) => r.statut === "running");
  if (actif) return { etat: "running", etape: actif.etape, date: actif.debut };

  const collecte = reussi("sofascore");
  if (!collecte) return { etat: "empty" };
  const date = collecte.fin ?? collecte.debut;

  const enEchec = ESSENTIELLES.find((e) => {
    const dernier = tries.find((r) => r.etape === e);
    return dernier !== undefined && dernier.statut !== "success";
  });
  if (enEchec) return { etat: "blocked", etape: enEchec, date };

  // Les données n'arrivent sur le site qu'après les trois étapes, dans l'ordre.
  let avant = date;
  for (const e of ["silver", "public", "score"] as const) {
    const r = reussi(e);
    if (!r || r.debut < avant) return { etat: "pending", date };
    avant = r.debut;
  }
  return { etat: maintenant - date > FRAICHEUR_MAX ? "old" : "fresh", date };
}
