// Page club : niveau de chaque secteur, comparé aux clubs du même championnat.
export const SECTEURS = {
  gardien: ["GK"],
  axe: ["CB"],
  cotes: ["LB", "RB"],
  milieu: ["CM", "AM"],
  ailes: ["LW", "RW"],
  pointe: ["FW"],
} as const;
export type Secteur = keyof typeof SECTEURS;

export type LigneEffectif = { equipe_id: number; poste_id: string; age: number | null; minutes: number; score: number | null };

export type BilanSecteur<T> = {
  secteur: Secteur;
  joueurs: T[]; // les joueurs du club, le plus utilisé d'abord
  niveau: number | null; // score moyen, pondéré par les minutes
  rang: number | null;
  clubs: number; // clubs classés dans ce secteur
  avis: "fort" | "faible" | null;
};

// Classer deux ou trois clubs n'apprend rien : pas d'avis en dessous.
const CLUBS_MINIMUM = 6;

function niveauMoyen(lignes: LigneEffectif[]): number | null {
  const notes = lignes.filter((l) => l.score !== null && l.minutes > 0);
  const minutes = notes.reduce((s, l) => s + l.minutes, 0);
  return minutes === 0 ? null : notes.reduce((s, l) => s + l.score! * l.minutes, 0) / minutes;
}

function parClub<T extends LigneEffectif>(lignes: T[]): Map<number, T[]> {
  const clubs = new Map<number, T[]>();
  for (const l of lignes) clubs.set(l.equipe_id, [...(clubs.get(l.equipe_id) ?? []), l]);
  return clubs;
}

/** Écarte les clubs aux données partielles (barrages de promotion, par
 *  exemple) : moins de la moitié du temps de jeu médian. */
export function clubsComplets<T extends LigneEffectif>(club: number, lignes: T[]): T[] {
  const minutes = new Map([...parClub(lignes)].map(([id, l]) => [id, l.reduce((s, x) => s + x.minutes, 0)]));
  const triees = [...minutes.values()].sort((a, b) => a - b);
  const seuil = (triees[Math.floor(triees.length / 2)] ?? 0) / 2;
  return lignes.filter((l) => l.equipe_id === club || minutes.get(l.equipe_id)! >= seuil);
}

/** Bilan par secteur. `lignes` : tous les joueurs du championnat. Le premier
 *  tiers des clubs est « fort », le dernier « faible ». */
export function bilanSecteurs<T extends LigneEffectif>(club: number, lignes: T[]): BilanSecteur<T>[] {
  return (Object.keys(SECTEURS) as Secteur[]).map((secteur) => {
    const clubs = parClub(lignes.filter((l) => (SECTEURS[secteur] as readonly string[]).includes(l.poste_id)));
    const joueurs = [...(clubs.get(club) ?? [])].sort((a, b) => b.minutes - a.minutes);
    const niveau = niveauMoyen(joueurs);
    const niveaux = [...clubs.values()].map(niveauMoyen).filter((n) => n !== null);
    const rang = niveau === null ? null : niveaux.filter((n) => n > niveau).length + 1;
    const tiers = Math.floor(niveaux.length / 3);
    const avis =
      rang === null || niveaux.length < CLUBS_MINIMUM ? null
      : rang <= tiers ? "fort"
      : rang > niveaux.length - tiers ? "faible"
      : null;
    return { secteur, joueurs, niveau, rang, clubs: niveaux.length, avis };
  });
}

/** Part du temps de jeu donnée aux 23 ans et moins, et rang dans le championnat. */
export function partJeunes(club: number, lignes: LigneEffectif[], ageMax: number) {
  const parts = new Map(
    [...parClub(lignes)].map(([id, l]) => {
      const total = l.reduce((s, x) => s + x.minutes, 0);
      const jeunes = l.reduce((s, x) => s + (x.age !== null && x.age <= ageMax ? x.minutes : 0), 0);
      return [id, total === 0 ? 0 : (100 * jeunes) / total] as const;
    })
  );
  const part = parts.get(club) ?? 0;
  return { part, rang: [...parts.values()].filter((p) => p > part).length + 1, clubs: parts.size };
}
