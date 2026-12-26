import { NextRequest } from "next/server";
import { rechercherJoueurs } from "@/lib/queries/recherche";
import { getLigues, getSaisons } from "@/lib/queries/referentiels";
import { lireRecherche, MAX_EXPORT, STATS } from "@/lib/recherche";

const COLONNES = [
  "joueur", "equipes", "ligue", "poste_id", "age", "nationalite_principale", "pied_dominant",
  "taille_cm", "minutes", "score", "valeur_marchande", "valeur_maj", "fin_contrat", ...STATS,
] as const;

function cellule(v: unknown): string {
  if (v == null) return "";
  let s = String(v);
  // Un texte commençant ainsi serait lu comme une formule par Excel.
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

// Export de TOUS les résultats d'une recherche (mêmes paramètres que
// /recherche), pas seulement de la page affichée.
export async function GET(req: NextRequest) {
  const [ligues, saisons] = await Promise.all([getLigues(), getSaisons()]);
  const recherche = lireRecherche(req.nextUrl.searchParams, ligues.map((l) => l.ligue_id), saisons);
  const rows = await rechercherJoueurs({ ...recherche, page: 1 }, MAX_EXPORT);
  const lignes = [COLONNES.join(","), ...rows.map((r) => COLONNES.map((c) => cellule(r[c])).join(","))];
  // \uFEFF : sans cette marque, Excel affiche mal les accents.
  return new Response("\uFEFF" + lignes.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="radarpepites_${recherche.saison}.csv"`,
    },
  });
}
