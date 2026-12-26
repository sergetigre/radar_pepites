// Suivi public des mises à jour, en lecture seule. La version complète, avec
// les boutons et les erreurs, reste locale (tools/pipeline-ui) : mêmes règles
// de calcul que son lib/suivi.ts.
export const ETAPES = [
  "sofascore", "fbref", "effectifs", "profils", "images",
  "silver", "public", "score", "controle", "gold_views",
] as const;
export type Etape = (typeof ETAPES)[number];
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
