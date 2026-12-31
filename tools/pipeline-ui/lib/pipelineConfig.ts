// Config du pipeline : structure fixe (pas d'édition du flux, cf. notice).
// Mêmes clés que tools/pipeline_shared.py (STEPS et QUOTIDIEN), pour que les
// statuts lus dans public.pipeline_runs correspondent aux étapes lancées.

export type Stage = "collecte" | "consolidation" | "modelisation";

export const STAGE_LABELS: Record<Stage, string> = {
  collecte: "Collecte",
  consolidation: "Consolidation",
  modelisation: "Modélisation",
};

export type StepKey =
  | "sofascore" | "fbref" | "effectifs" | "profils" | "images" | "matchs" | "avancees"
  | "silver" | "public" | "score" | "controle" | "gold_views";

export type StepConfig = {
  key: StepKey;
  stage: Stage;
  label: string;
  description: string;
  // Sans elle, le site ne reçoit pas les nouvelles données. L'échec des
  // autres étapes laisse la mise à jour aller au bout.
  essentielle?: boolean;
  // Peut aussi reprendre toutes les saisons (long).
  toutesSaisons?: boolean;
  position: { x: number; y: number };
};

// Dans l'ordre de la mise à jour : CHAINE dans tools/pipeline_shared.py.
export const STEPS: StepConfig[] = [
  {
    key: "sofascore", stage: "collecte", label: "Sofascore", essentielle: true, toutesSaisons: true,
    description: "Statistiques des 10 championnats, avec un vrai navigateur.",
    position: { x: 0, y: 0 },
  },
  {
    key: "fbref", stage: "collecte", label: "FBref", toutesSaisons: true,
    description: "Statistiques complémentaires des 5 grands championnats.",
    position: { x: 250, y: 0 },
  },
  {
    key: "effectifs", stage: "collecte", label: "Fins de contrat",
    description: "Fins de contrat et valeurs marchandes, lues dans l'effectif de chaque club.",
    position: { x: 500, y: 0 },
  },
  {
    key: "profils", stage: "collecte", label: "Profils",
    description: "Joueurs sans fiche, et une partie des moins de 24 ans chaque jour.",
    position: { x: 750, y: 0 },
  },
  {
    key: "matchs", stage: "collecte", label: "Matchs",
    description: "Matchs terminés depuis le dernier passage, avec les statistiques de chaque joueur. Écrit directement dans la base.",
    position: { x: 1000, y: 0 },
  },
  {
    key: "avancees", stage: "collecte", label: "Stats avancées",
    description: "Duels, centres, erreurs et autres statistiques en plus. Au premier passage, reprend aussi les saisons passées. Écrit directement dans la base.",
    position: { x: 0, y: 170 },
  },
  {
    key: "silver", stage: "consolidation", label: "Bronze → Silver", essentielle: true,
    description: "Nettoie et fusionne les fichiers collectés.",
    position: { x: 250, y: 170 },
  },
  {
    key: "public", stage: "modelisation", label: "Silver → Public", essentielle: true,
    description: "Reconstruit les tables lues par le site.",
    position: { x: 500, y: 170 },
  },
  {
    key: "score", stage: "modelisation", label: "Score Pépite", essentielle: true,
    description: "Calcule les rangs par poste, puis le Score Pépite.",
    position: { x: 750, y: 170 },
  },
  {
    key: "controle", stage: "modelisation", label: "Contrôle",
    description: "Cherche les joueurs disparus, les statistiques vides et les valeurs impossibles. Ne corrige rien.",
    position: { x: 250, y: 340 },
  },
  {
    key: "images", stage: "collecte", label: "Images",
    description: "Photos et logos manquants. Écrit directement dans la base.",
    position: { x: 500, y: 340 },
  },
  {
    key: "gold_views", stage: "modelisation", label: "Vues Gold",
    description: "Redéploie les vues gold.*. Leurs calculs se refont seuls à chaque lecture.",
    position: { x: 750, y: 340 },
  },
];

export const STEPS_BY_KEY = Object.fromEntries(STEPS.map((s) => [s.key, s])) as Record<StepKey, StepConfig>;

export const EDGES = STEPS.slice(1).map((s, i) => ({ source: STEPS[i].key, target: s.key }));

// Ce que la page peut lancer en plus des étapes seules.
export const OPERATIONS = {
  maj: "Tout mettre à jour",
  charger: "Charger la dernière collecte",
} as const;
export type Operation = StepKey | keyof typeof OPERATIONS;

export const estOperation = (v: unknown): v is Operation =>
  typeof v === "string" && (Object.hasOwn(STEPS_BY_KEY, v) || Object.hasOwn(OPERATIONS, v));

export const nomOperation = (o: Operation): string =>
  o in OPERATIONS ? OPERATIONS[o as keyof typeof OPERATIONS] : STEPS_BY_KEY[o as StepKey].label;
