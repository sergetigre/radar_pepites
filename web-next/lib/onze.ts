import type { ClassementRow } from "@/lib/queries/joueurs";
import type { TopGkScoreRow } from "@/lib/queries/gardiens";

export type JoueurOnze = {
  joueur_id: number;
  joueur: string;
  equipe: string;
  poste_id: string;
  score: number | null;
};

export type PlaceOnze = {
  cle: string;
  poste: string;
  x: number; // % depuis son but
  y: number; // % depuis la gauche
  joueurs: JoueurOnze[]; // titulaire puis remplaçants
};

// Formation à 2 CM + 1 AM : le pipeline classe tous les milieux défensifs en
// CM. `rang` départage les deux joueurs d'un même poste (CB, CM) : le premier
// prend les rangs 1 et 3, le second les rangs 2 et 4, donc jamais le même
// remplaçant.
export const PLACES = [
  { cle: "GK", poste: "GK", x: 6, y: 50, rang: 0, pas: 1 },
  { cle: "LB", poste: "LB", x: 27, y: 12, rang: 0, pas: 1 },
  { cle: "CB1", poste: "CB", x: 23, y: 37, rang: 0, pas: 2 },
  { cle: "CB2", poste: "CB", x: 23, y: 63, rang: 1, pas: 2 },
  { cle: "RB", poste: "RB", x: 27, y: 88, rang: 0, pas: 1 },
  { cle: "CM1", poste: "CM", x: 46, y: 28, rang: 0, pas: 2 },
  { cle: "CM2", poste: "CM", x: 46, y: 72, rang: 1, pas: 2 },
  { cle: "AM", poste: "AM", x: 65, y: 50, rang: 0, pas: 1 },
  { cle: "LW", poste: "LW", x: 80, y: 14, rang: 0, pas: 1 },
  { cle: "FW", poste: "FW", x: 88, y: 50, rang: 0, pas: 1 },
  { cle: "RW", poste: "RW", x: 80, y: 86, rang: 0, pas: 1 },
];

/** `classement` doit être trié du meilleur score au moins bon. */
export function composerOnze(classement: ClassementRow[], gardiens: TopGkScoreRow[]): PlaceOnze[] {
  return PLACES.map(({ cle, poste, x, y, rang, pas }) => {
    const source =
      poste === "GK"
        ? gardiens.map((g) => ({ ...g, poste_id: "GK" }))
        : classement.filter((r) => r.poste_id === poste);
    const joueurs = source
      .slice(0, pas === 2 ? 4 : 3)
      .filter((_, i) => i % pas === rang)
      .map((r) => ({
        joueur_id: r.joueur_id,
        joueur: r.joueur,
        equipe: r.equipe,
        poste_id: poste,
        score: r.score_corrige,
      }));
    return { cle, poste, x, y, joueurs };
  });
}

// Interpolation linéaire entre les deux valeurs voisines (comme numpy).
export function quantile(valeurs: number[], q: number): number {
  const tri = [...valeurs].sort((a, b) => a - b);
  if (tri.length === 0) return NaN;
  const pos = (tri.length - 1) * q;
  const bas = Math.floor(pos);
  return tri[bas] + (pos - bas) * ((tri[bas + 1] ?? tri[bas]) - tri[bas]);
}

/** Score dans les 20 % les plus hauts, temps de jeu sous la médiane. */
export function pepitesSousCotees(classement: ClassementRow[], n = 5): ClassementRow[] {
  const notes = classement.filter((r) => r.score_corrige != null);
  const seuil = quantile(notes.map((r) => r.score_corrige as number), 0.8);
  const mediane = quantile(classement.map((r) => r.minutes), 0.5);
  return notes
    .filter((r) => (r.score_corrige as number) >= seuil && r.minutes < mediane)
    .slice(0, n);
}

// Dernier mot du nom : "Lamine Yamal" -> "Yamal", mais "van Oevelen" reste
// entier (particule en minuscules).
export function nomMaillot(nom: string): string {
  const mots = nom.split(" ");
  let i = mots.length - 1;
  while (i > 1 && mots[i - 1] === mots[i - 1].toLowerCase()) i--;
  return mots.slice(i).join(" ");
}
