import { PLACES } from "@/lib/onze";

// Meilleure équipe pour un budget : un choix par poste (deux pour CB et CM),
// Score total le plus haut sans dépasser le budget. C'est un « sac à dos à
// choix multiples », résolu exactement, au pas de 100 000 €.
const PAS = 100_000;

export type Candidat = { joueur_id: number; poste_id: string; valeur_marchande: number; score: number };
type Option<T> = { cout: number; score: number; joueurs: T[] };

const cout = (c: Candidat) => Math.ceil(c.valeur_marchande / PAS);

/** Garde les options utiles : chacune plus chère doit être meilleure. */
function utiles<T>(options: Option<T>[]): Option<T>[] {
  let meilleur = -Infinity;
  return options
    .sort((a, b) => a.cout - b.cout || b.score - a.score)
    .filter((o) => o.score > meilleur && ((meilleur = o.score), true));
}

function optionsDuPoste<T extends Candidat>(candidats: T[], nombre: number): Option<T>[] {
  const seuls = candidats.map((c) => ({ cout: cout(c), score: c.score, joueurs: [c] }));
  if (nombre === 1) return utiles(seuls);
  // Un joueur que deux autres battent, pour moins cher, n'est dans aucune paire utile.
  const tries = seuls.sort((a, b) => a.cout - b.cout || b.score - a.score);
  const retenus: Option<T>[] = [];
  for (const o of tries) if (retenus.filter((r) => r.score >= o.score).length < 2) retenus.push(o);
  return utiles(
    retenus.flatMap((a, i) =>
      retenus.slice(i + 1).map((b) => ({ cout: a.cout + b.cout, score: a.score + b.score, joueurs: [...a.joueurs, ...b.joueurs] }))
    )
  );
}

/** Onze joueurs dans l'ordre de PLACES, ou null si aucune équipe complète. */
export function composerEquipe<T extends Candidat>(candidats: T[], budget: number): T[] | null {
  const postes = [...new Set(PLACES.map((p) => p.poste))];
  const choix = postes.map((poste) =>
    optionsDuPoste(candidats.filter((c) => c.poste_id === poste), PLACES.filter((p) => p.poste === poste).length)
  );
  if (choix.some((o) => o.length === 0)) return null;
  // Au-delà du prix des meilleurs, un budget plus grand ne change rien.
  const max = Math.min(Math.floor(budget / PAS), choix.reduce((s, o) => s + o.at(-1)!.cout, 0));

  // total[b] : meilleur score avec b au plus ; pris[i][b] : option du poste i.
  let total = new Float64Array(max + 1);
  const pris: Int16Array[] = [];
  for (const options of choix) {
    const suivant = new Float64Array(max + 1).fill(-Infinity);
    const retenu = new Int16Array(max + 1).fill(-1);
    options.forEach((o, i) => {
      for (let b = o.cout; b <= max; b++) {
        const s = total[b - o.cout] + o.score;
        if (s > suivant[b]) {
          suivant[b] = s;
          retenu[b] = i;
        }
      }
    });
    total = suivant;
    pris.push(retenu);
  }
  if (total[max] === -Infinity) return null;

  const parPoste = new Map<string, T[]>();
  let reste = max;
  for (let i = postes.length - 1; i >= 0; i--) {
    const o = choix[i][pris[i][reste]];
    parPoste.set(postes[i], [...o.joueurs].sort((a, b) => b.score - a.score));
    reste -= o.cout;
  }
  return PLACES.map((p) => parPoste.get(p.poste)![p.rang]);
}
