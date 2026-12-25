/** Adresse de la fiche d'un joueur : les gardiens ont leurs propres stats. */
export function lienFiche(j: { joueur_id: number; poste_id?: string | null }, saison?: string): string {
  const page = j.poste_id === "GK" ? "/radar-gk" : "/radar-joueur";
  return `${page}?joueur_id=${j.joueur_id}${saison ? `&saison=${saison}` : ""}`;
}

/** Saison demandée si le joueur y a joué, sinon sa dernière saison complète
 *  (450 minutes et plus), sinon sa dernière saison tout court. */
export function choisirSaison(
  saisons: { saison_id: string; minutes: number }[],
  demandee: unknown
): string | undefined {
  const trouvee =
    saisons.find((s) => s.saison_id === demandee) ??
    saisons.findLast((s) => s.minutes >= 450) ??
    saisons.at(-1);
  return trouvee?.saison_id;
}
