import donnees from "@/lib/score-poids.json";

// Copie des poids de etl/load/gold_builder.py ; tests/test_poids_affiches.py
// vérifie qu'elle reste identique au calcul.
const POSTES = donnees.postes as unknown as Record<string, Record<string, number> | string>;
export const COEFFICIENTS: Record<string, number> = donnees.ligues;

/** Poids de chaque stat à un poste. Certains postes suivent les poids d'un autre. */
export function poidsDuPoste(poste: string): Record<string, number> {
  const p = POSTES[poste];
  return typeof p === "string" ? poidsDuPoste(p) : (p ?? {});
}

export type PartScore = { stat: string; rang: number; poids: number; points: number; maximum: number };

/** Décompose un Score Pépite : points apportés par chaque stat, sur le
 *  maximum possible. Une stat absente ne compte pas : les autres pèsent plus. */
export function expliquerScore(
  row: object & { score_pepite: number | null; score_pepite_corrige: number | null },
  poste: string
): { parts: PartScore[]; avant: number; apres: number; coefficient: number } | null {
  if (!row.score_pepite || row.score_pepite_corrige === null) return null;
  const rangs = row as Record<string, unknown>;
  const presentes = Object.entries(poidsDuPoste(poste)).flatMap(([stat, poids]) => {
    const rang = rangs[stat];
    return typeof rang === "number" ? [{ stat, rang, poids }] : [];
  });
  const total = presentes.reduce((s, p) => s + p.poids, 0);
  if (total === 0) return null;
  // Le calcul a changé depuis cette note : l'expliquer avec les nouveaux poids serait faux.
  const recalcule = presentes.reduce((s, p) => s + p.rang * p.poids, 0) / total;
  if (Math.abs(recalcule - row.score_pepite) > 0.1) return null;
  const parts = presentes
    .map((p) => ({ ...p, poids: p.poids / total, points: (p.rang * p.poids) / total, maximum: (100 * p.poids) / total }))
    .sort((a, b) => b.points - a.points);
  return {
    parts,
    avant: row.score_pepite,
    apres: row.score_pepite_corrige,
    coefficient: row.score_pepite_corrige / row.score_pepite,
  };
}
