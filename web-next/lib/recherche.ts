// Recherche recruteur : critères <-> URL. Client-safe (aucun accès base) :
// une recherche EST une URL, donc partageable et enregistrable sans compte.

import { ALL_POSTES } from "@/lib/constants/postes";
import { getParam, parseList } from "@/lib/filters";

// Stats proposées en seuil minimum. La clé sert de paramètre d'URL et de nom
// de colonne (requête : lib/queries/recherche.ts).
/** Statistiques avancées, lues dans public.stats_avancees. */
export const STATS_AVANCEES = [
  "npgoals_p90", "npxg_p90", "passes_tiers_p90", "centres_p90",
  "recuperations_p90", "gagnes_haut_p90", "duels_sol_pct", "duels_aeriens_pct",
] as const;
export const STATS_JOUEUR = [
  "buts_p90", "xg_p90", "passes_dec_p90", "xag_p90", "key_passes_p90",
  "dribbles_p90", "tackles_p90", "interceptions_p90", "passes_pct", ...STATS_AVANCEES,
] as const;
export const STATS_GARDIEN = ["saves_p90", "goals_prevented"] as const;
export const STATS = [...STATS_JOUEUR, ...STATS_GARDIEN] as const;
export type Stat = (typeof STATS)[number];

// Colonnes montrées d'office quand on cherche un seul type de poste.
const LATERAL: Stat[] = ["passes_tiers_p90", "centres_p90", "duels_sol_pct"];
const AILIER: Stat[] = ["npgoals_p90", "key_passes_p90", "dribbles_p90"];
const CENTRAL: Stat[] = ["duels_aeriens_pct", "duels_sol_pct", "interceptions_p90"];
const MILIEU: Stat[] = ["passes_tiers_p90", "recuperations_p90", "key_passes_p90"];
const REPERES: Record<string, Stat[]> = {
  GK: ["saves_p90", "goals_prevented"],
  CB: CENTRAL, DF: CENTRAL, LB: LATERAL, RB: LATERAL, CM: MILIEU, MF: MILIEU,
  AM: ["key_passes_p90", "xag_p90", "npgoals_p90"],
  LW: AILIER, RW: AILIER,
  FW: ["npgoals_p90", "npxg_p90", "duels_aeriens_pct"],
};
export function reperes(postes: string[]): Stat[] {
  const premier = REPERES[postes[0]];
  return premier && postes.every((p) => REPERES[p] === premier) ? premier : ["npgoals_p90", "key_passes_p90", "duels_sol_pct"];
}

// MF et DF : joueurs dont la source ne donne pas le poste précis (115 U23 en
// 2025-2026). Sans eux ici, la recherche ne les trouverait jamais.
// DM absent : le pipeline classe tous les milieux défensifs en CM.
export const POSTES_CHAMP = [...ALL_POSTES.filter((p) => p !== "DM"), "MF", "DF"];
export const PIEDS = ["Right", "Left", "Both"] as const;
export const TRIS = ["score", "valeur_asc", "valeur_desc", "age", "minutes", "forme", ...STATS] as const;
export type Tri = (typeof TRIS)[number];

// Sous ce temps de jeu, un chiffre par 90 minutes ne veut rien dire (1 but en
// 6 minutes = 15 buts/90). Mêmes seuils que les percentiles du pipeline.
export const MINUTES_FIABLES = 450;
export const MINUTES_FIABLES_GARDIEN = 270;

export const MOIS_CONTRAT = [6, 12, 18, 24] as const;

export const PAR_PAGE = 25;
export const MAX_GRAPHIQUE = 300;
export const MAX_EXPORT = 3000;

export type Recherche = {
  saison: string;
  ligues: string[];
  postes: string[]; // par défaut tous les joueurs de champ ; gardiens : ["GK"]
  nationalites: string[] | null; // null = toutes, y compris inconnue
  pied: string | null;
  ageMin: number | null;
  ageMax: number | null;
  tailleMin: number | null;
  minutesMin: number | null;
  scoreMin: number | null;
  formeMin: number | null; // note moyenne des 5 derniers matchs
  valeurMin: number | null; // euros
  valeurMax: number | null; // euros ; exclut les joueurs sans valeur connue
  contrat: number | null; // fin de contrat dans les N mois
  stats: Partial<Record<Stat, number>>;
  tri: Tri;
  vue: "tableau" | "graphique";
  page: number;
};

type Params = URLSearchParams | Record<string, string | string[] | undefined>;

function nombre(params: Params, cle: string): number | null {
  const brut = getParam(params, cle)?.trim().replace(",", ".");
  if (!brut) return null;
  const n = Number(brut);
  return Number.isFinite(n) ? n : null;
}

// Les colonnes comparées sont entières en base : 20.5 y ferait échouer la requête.
function entier(params: Params, cle: string): number | null {
  const n = nombre(params, cle);
  return n === null || Math.abs(n) > 2_000_000_000 ? null : Math.round(n);
}

export function lireRecherche(params: Params, ligueIds: string[], saisons: string[]): Recherche {
  const saison = getParam(params, "saison");
  const nat = getParam(params, "nat");
  const pied = getParam(params, "pied");
  const tri = getParam(params, "tri");
  const stats: Recherche["stats"] = {};
  for (const s of STATS) {
    const min = nombre(params, s);
    if (min !== null) stats[s] = min;
  }
  return {
    saison: saison && saisons.includes(saison) ? saison : (saisons[0] ?? ""),
    ligues: parseList(getParam(params, "ligues"), ligueIds),
    postes: parseList(getParam(params, "postes"), POSTES_CHAMP),
    nationalites: nat === undefined ? null : parseList(nat, []),
    pied: PIEDS.find((p) => p === pied) ?? null,
    ageMin: entier(params, "age_min"),
    ageMax: entier(params, "age_max"),
    tailleMin: entier(params, "taille_min"),
    minutesMin: entier(params, "min_min"),
    scoreMin: nombre(params, "score_min"),
    formeMin: nombre(params, "forme_min"),
    valeurMin: entier(params, "valeur_min"),
    valeurMax: entier(params, "valeur_max"),
    contrat: MOIS_CONTRAT.find((m) => m === entier(params, "contrat")) ?? null,
    stats,
    tri: TRIS.find((x) => x === tri) ?? "score",
    vue: getParam(params, "vue") === "graphique" ? "graphique" : "tableau",
    page: Math.min(Math.max(entier(params, "page") ?? 1, 1), 10_000),
  };
}

// --- Recherches enregistrées (dans le navigateur, sans compte) -------------

export type RechercheEnregistree = { nom: string; url: string };
const CLE_STOCKAGE = "radarpepites.recherches";
const MAX_ENREGISTREES = 30;

export function listerRecherches(stockage: Pick<Storage, "getItem">): RechercheEnregistree[] {
  try {
    const lu: unknown = JSON.parse(stockage.getItem(CLE_STOCKAGE) ?? "[]");
    if (!Array.isArray(lu)) return [];
    return lu.filter((r) => typeof r?.nom === "string" && typeof r?.url === "string");
  } catch {
    return []; // stockage bloqué ou contenu illisible
  }
}

/** Même nom = remplacement. La page courante n'est pas retenue. */
export function enregistrerRecherche(
  stockage: Pick<Storage, "getItem" | "setItem">,
  nom: string,
  params: URLSearchParams
): RechercheEnregistree[] {
  const propres = new URLSearchParams(params);
  propres.delete("page");
  const autres = listerRecherches(stockage).filter((r) => r.nom !== nom);
  const liste = [{ nom, url: propres.toString() }, ...autres].slice(0, MAX_ENREGISTREES);
  stockage.setItem(CLE_STOCKAGE, JSON.stringify(liste));
  return liste;
}

export function supprimerRecherche(
  stockage: Pick<Storage, "getItem" | "setItem">,
  nom: string
): RechercheEnregistree[] {
  const liste = listerRecherches(stockage).filter((r) => r.nom !== nom);
  stockage.setItem(CLE_STOCKAGE, JSON.stringify(liste));
  return liste;
}

/** Annule une suppression : la recherche revient à la même place. */
export function restaurerRecherche(
  stockage: Pick<Storage, "getItem" | "setItem">,
  recherche: RechercheEnregistree,
  position: number
): RechercheEnregistree[] {
  const liste = listerRecherches(stockage).filter((r) => r.nom !== recherche.nom);
  liste.splice(position, 0, recherche);
  stockage.setItem(CLE_STOCKAGE, JSON.stringify(liste));
  return liste;
}

// L'enregistrement et la liste sont dans deux composants distincts : cet
// évènement les accorde (l'évènement "storage" ne prévient que les AUTRES
// onglets).
const EVENEMENT = "radarpepites:recherches";
export const signalerChangement = () => window.dispatchEvent(new Event(EVENEMENT));
export function abonnerChangement(rappel: () => void): () => void {
  window.addEventListener(EVENEMENT, rappel);
  window.addEventListener("storage", rappel);
  return () => {
    window.removeEventListener(EVENEMENT, rappel);
    window.removeEventListener("storage", rappel);
  };
}
export function lireRecherchesBrutes(): string {
  try {
    return window.localStorage.getItem(CLE_STOCKAGE) ?? "";
  } catch {
    return ""; // stockage bloqué par le navigateur
  }
}
