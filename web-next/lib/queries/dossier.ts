import { bonnesAffaires } from "@/lib/affaires";
import { statsDuPoste } from "@/lib/charts-config";
import { familles, type Famille } from "@/lib/empreinte";
import fr from "@/lib/i18n/dictionaries/fr";
import { choisirSaison } from "@/lib/fiche";
import { lirePhrase } from "@/lib/phrase";
import { getJeunesEvalues } from "@/lib/queries/affaires";
import { getProchainsMatchs, type ProchainMatch } from "@/lib/queries/calendrier";
import { getGkFiche } from "@/lib/queries/gardiens";
import { getJoueurFiche, getProgressionJoueur, getRangPoste } from "@/lib/queries/joueurs";
import { getMatchsJoueur } from "@/lib/queries/matchs";
import { rechercherJoueurs, type ResultatRecherche } from "@/lib/queries/recherche";
import { getLigues, getSaisons } from "@/lib/queries/referentiels";
import { trouverConfirmes, trouverRemplacants, type Remplacant } from "@/lib/queries/remplacants";
import { colonneStat } from "@/lib/rangs";
import { lireRecherche } from "@/lib/recherche";
import type { Sujet } from "@/lib/vedette";

export type Fort = { stat: string; rang: number; valeur: number };

export type Dossier = {
  id: number;
  nom: string;
  saison: string;
  poste: string;
  age: number;
  equipe: string;
  ligue: string;
  minutes: number;
  valeur: number | null;
  contrat: string | null; // fin de contrat, aaaa-mm-jj
  score: number | null;
  rang: number | null; // parmi les 23 ans et moins de son poste
  familles: Famille[];
  forts: Fort[];
  notes: { debut: number; note: number; adversaire: string }[]; // la plus ancienne d'abord
  remplacants: Remplacant[]; // moins chers que lui
  confirmes: Remplacant[];
  reference: number | null; // valeur des joueurs du même niveau, s'il est une bonne affaire
  matchs: ProchainMatch[];
  recherche: { phrase: string; joueurs: ResultatRecherche[] };
};

const NOTES = 5;
const NOTES_MINIMUM = 3;
const MOINS_CHER = 0.6;

// « 38 700 000 » -> 40 : un budget que l'on écrirait soi-même.
function budgetRond(euros: number): number {
  const m = euros / 1_000_000;
  const pas = m > 50 ? 10 : m > 10 ? 5 : 1;
  return Math.ceil(m / pas) * pas;
}

/** Tout ce que le studio peut raconter d'un joueur, sur la saison en cours. */
export async function getDossier(id: number): Promise<Dossier | null> {
  const [progression, ligues, saisons] = await Promise.all([getProgressionJoueur(id), getLigues(), getSaisons()]);
  const saison = choisirSaison(progression, saisons[0]);
  const fiche = saison ? await getJoueurFiche(id, saison) : null;
  if (!saison || !fiche) return null;
  const poste = fiche.poste_id || fiche.poste_principal || "CM";
  const gardien = poste === "GK";
  const row = gardien ? await getGkFiche(id, saison) : fiche;
  if (!row) return null;

  const valeur = fiche.valeur_marchande;
  const nomPoste = (fr.postes.labels[poste as keyof typeof fr.postes.labels] ?? poste).replace(/ \(.*/, "");
  const phrase =
    `${nomPoste} de ${fiche.age} ans ou moins` +
    (valeur ? ` à moins de ${budgetRond(valeur)} M€` : "");
  const criteres = lireRecherche(
    lirePhrase(phrase, ligues.map((l) => ({ id: l.ligue_id, noms: [l.nom_complet] })), [], saisons),
    ligues.map((l) => l.ligue_id),
    saisons
  );
  const cherche = { budget: valeur ? (valeur * MOINS_CHER) / 1_000_000 : null, ageMax: 23, ligue: "", pied: "" };

  const [rang, joues, remplacants, confirmes, jeunes, matchs, joueurs] = await Promise.all([
    getRangPoste(id, saison),
    getMatchsJoueur(id, saison),
    valeur ? trouverRemplacants(id, saison, poste, cherche, 3) : { joueurs: [] },
    trouverConfirmes(id, saison, poste),
    getJeunesEvalues(saison),
    getProchainsMatchs([id], 3),
    rechercherJoueurs({ ...criteres, saison }, 5),
  ]);

  const valeurs = row as unknown as Record<string, unknown>;
  const forts = statsDuPoste(poste)
    .flatMap((stat) => {
      const [r, v] = [valeurs[stat], valeurs[colonneStat(stat) ?? ""]];
      return typeof r === "number" && r >= 50 && typeof v === "number" ? [{ stat, rang: r, valeur: v }] : [];
    })
    .sort((a, b) => b.rang - a.rang)
    .slice(0, 5);
  const notes = joues
    .flatMap((m) => (m.note === null ? [] : [{ debut: m.debut, note: m.note, adversaire: m.a_domicile ? m.exterieur : m.domicile }]))
    .slice(0, NOTES)
    .reverse();

  return {
    id, saison, poste, rang, forts, confirmes, matchs,
    nom: fiche.nom_complet,
    age: fiche.age,
    equipe: fiche.equipe,
    ligue: fiche.ligue,
    minutes: fiche.minutes,
    valeur,
    contrat: fiche.fin_contrat ?? null,
    score: fiche.score_pepite_corrige,
    familles: familles(row, gardien),
    notes: notes.length >= NOTES_MINIMUM ? notes : [],
    remplacants: remplacants.joueurs,
    reference: bonnesAffaires(jeunes).find((j) => j.joueur_id === id)?.reference ?? null,
    recherche: { phrase, joueurs },
  };
}

/** Les fonctions de l'appli que ce joueur permet de montrer. */
export function sujetsPossibles(d: Dossier): Sujet[] {
  const possible: Record<Sujet, boolean> = {
    profil: d.score !== null && d.familles.length > 0,
    forme: d.notes.length > 0,
    remplacants: d.remplacants.length > 0,
    ressemble: d.confirmes.length > 0,
    affaire: d.reference !== null,
    recherche: d.recherche.joueurs.some((j) => j.joueur_id === d.id),
    match: d.matchs.length > 0,
  };
  return (Object.keys(possible) as Sujet[]).filter((s) => possible[s]);
}
