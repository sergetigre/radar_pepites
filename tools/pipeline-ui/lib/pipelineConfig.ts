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
  | "sofascore" | "fbref" | "effectifs" | "profils" | "images" | "matchs"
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
    key: "images", stage: "collecte", label: "Images",
    description: "Photos et logos manquants. Écrit directement dans la base.",
    position: { x: 1000, y: 0 },
  },
  {
    key: "matchs", stage: "collecte", label: "Matchs",
    description: "Matchs terminés depuis le dernier passage, avec les statistiques de chaque joueur. Écrit directement dans la base.",
    position: { x: 1000, y: 170 },
  },
  {
    key: "silver", stage: "consolidation", label: "Bronze → Silver", essentielle: true,
    description: "Nettoie et fusionne les fichiers collectés.",
    position: { x: 375, y: 170 },
  },
  {
    key: "public", stage: "modelisation", label: "Silver → Public", essentielle: true,
    description: "Reconstruit les tables lues par le site.",
    position: { x: 125, y: 340 },
  },
  {
    key: "score", stage: "modelisation", label: "Score Pépite", essentielle: true,
    description: "Calcule les rangs par poste, puis le Score Pépite.",
    position: { x: 375, y: 340 },
  },
  {
    key: "controle", stage: "modelisation", label: "Contrôle",
    description: "Cherche les joueurs disparus, les statistiques vides et les valeurs impossibles. Ne corrige rien.",
    position: { x: 625, y: 340 },
  },
  {
    key: "gold_views", stage: "modelisation", label: "Vues Gold",
    description: "Redéploie les vues gold.*. Utile seulement après un changement de leur code.",
    position: { x: 875, y: 340 },
  },
];

export const STEPS_BY_KEY = Object.fromEntries(STEPS.map((s) => [s.key, s])) as Record<StepKey, StepConfig>;

// Dépendances réelles. Images et Matchs n'alimentent aucune autre étape.
export const EDGES: { source: StepKey; target: StepKey }[] = [
  { source: "sofascore", target: "silver" },
  { source: "fbref", target: "silver" },
  { source: "effectifs", target: "silver" },
  { source: "profils", target: "silver" },
  { source: "silver", target: "public" },
  { source: "public", target: "score" },
  { source: "score", target: "controle" },
];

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
