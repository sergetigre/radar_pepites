// « Ma liste » : joueurs suivis, gardés dans ce navigateur (aucun compte).
// Score et valeur sont notés à l'ajout, pour montrer ce qui a changé depuis.
export type Suivi = {
  id: number;
  note: string;
  ajoute: string; // AAAA-MM-JJ
  saison: string;
  score: number | null;
  valeur: number | null;
};

const CLE = "radarpepites.liste";
const EVENEMENT = "radarpepites:liste";
export const MAX_SUIVIS = 60;
export const MAX_NOTE = 200;

type Stockage = Pick<Storage, "getItem" | "setItem">;

const nombre = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function lireListe(brut: string | null): Suivi[] {
  try {
    const lu: unknown = JSON.parse(brut || "[]");
    if (!Array.isArray(lu)) return [];
    return lu.flatMap((s) =>
      Number.isSafeInteger(s?.id) && s.id > 0
        ? [{
            id: s.id,
            note: typeof s.note === "string" ? s.note : "",
            ajoute: typeof s.ajoute === "string" ? s.ajoute : "",
            saison: typeof s.saison === "string" ? s.saison : "",
            score: nombre(s.score),
            valeur: nombre(s.valeur),
          }]
        : []
    );
  } catch {
    return []; // contenu illisible
  }
}

/** Applique un changement à la liste. Faux si le navigateur bloque le stockage. */
export function modifierListe(changer: (liste: Suivi[]) => Suivi[], stockage: Stockage = window.localStorage): boolean {
  try {
    stockage.setItem(CLE, JSON.stringify(changer(lireListe(stockage.getItem(CLE))).slice(0, MAX_SUIVIS)));
  } catch {
    return false;
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENEMENT));
  return true;
}

export const ajouter = (nouveaux: Suivi[]) => (liste: Suivi[]) => [
  ...nouveaux.filter((n) => !liste.some((s) => s.id === n.id)),
  ...liste,
];
export const retirer = (id: number) => (liste: Suivi[]) => liste.filter((s) => s.id !== id);
export const remettre = (suivi: Suivi, position: number) => (liste: Suivi[]) => {
  const autres = liste.filter((s) => s.id !== suivi.id);
  return [...autres.slice(0, position), suivi, ...autres.slice(position)];
};
export const annoter = (id: number, note: string) => (liste: Suivi[]) =>
  liste.map((s) => (s.id === id ? { ...s, note: note.slice(0, MAX_NOTE) } : s));

export function abonnerListe(rappel: () => void): () => void {
  window.addEventListener(EVENEMENT, rappel);
  window.addEventListener("storage", rappel);
  return () => {
    window.removeEventListener(EVENEMENT, rappel);
    window.removeEventListener("storage", rappel);
  };
}
export function listeBrute(): string {
  try {
    return window.localStorage.getItem(CLE) ?? "";
  } catch {
    return ""; // stockage bloqué par le navigateur
  }
}

/** Identifiants d'un lien partagé : « 12,34 ». */
export function lireIds(brut: string | null | undefined): number[] {
  const ids = (brut ?? "").split(",").map(Number).filter((n) => Number.isSafeInteger(n) && n > 0);
  return [...new Set(ids)].slice(0, MAX_SUIVIS);
}
