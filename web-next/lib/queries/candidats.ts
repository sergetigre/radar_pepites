import { bonnesAffaires } from "@/lib/affaires";
import { query } from "@/lib/db";
import { getProchainsMatchs } from "@/lib/queries/calendrier";
import { getNotesForme } from "@/lib/queries/matchs";
import { MINUTES_FIABLES, MINUTES_FIABLES_GARDIEN } from "@/lib/recherche";
import { euros, jourLong, note } from "@/lib/studio";
import { moisAnnee } from "@/lib/format";
import type { Sujet } from "@/lib/vedette";

type Jeune = {
  joueur_id: number; joueur: string; poste_id: string; age: number; equipe: string; ligue_id: string; club: string;
  score: number; valeur_marchande: number; fin_contrat: string | null;
};
export type Candidat = { id: number; nom: string; age: number; equipe: string; poste: string; titre: string; raison: string; sujet: Sujet };

const SEMAINE = 7 * 86_400_000;
// Parmi les meilleurs de chaque liste, un différent chaque semaine.
const ROTATION = 6;
const MOIS_CONTRAT = 12;
const GRANDS_CLUBS = 5; // par championnat, selon la valeur de l'effectif
const SUIVIS = 60; // meilleurs jeunes dont on lit le calendrier

/** Cinq joueurs à raconter cette semaine, chacun pour une raison différente.
 *  `deja` : joueurs déjà mis en vedette, à ne pas reproposer. */
export async function getCandidats(saison: string, deja: number[], maintenant: number): Promise<Candidat[]> {
  const [lus, notes, clubs] = await Promise.all([
    query<Jeune>`
      SELECT f.joueur_id, j.nom_complet AS joueur, f.poste_id, f.age, f.equipes AS equipe, f.ligue_id,
             e.team_id_ss::text || '' AS club, f.score_pepite_corrige AS score, j.valeur_marchande::float8 AS valeur_marchande,
             to_jsonb(j)->>'fin_contrat' AS fin_contrat -- absent tant que la colonne n'existe pas
      FROM public.fact_saison f
      JOIN public.dim_joueurs j ON j.joueur_id = f.joueur_id
      JOIN public.dim_equipes e ON e.equipe_id = f.equipe_id
      WHERE f.saison_id = ${saison} AND f.est_u23 AND f.score_pepite_corrige IS NOT NULL AND j.valeur_marchande > 0
        AND f.minutes >= CASE WHEN f.poste_id = 'GK' THEN ${MINUTES_FIABLES_GARDIEN}::int ELSE ${MINUTES_FIABLES}::int END
      ORDER BY f.score_pepite_corrige DESC, f.joueur_id
    `,
    getNotesForme(saison),
    query<{ club: number }>`
      SELECT club FROM (
        SELECT e.team_id_ss AS club, ROW_NUMBER() OVER (PARTITION BY f.ligue_id ORDER BY SUM(j.valeur_marchande) DESC) AS rang
        FROM public.fact_saison f
        JOIN public.dim_joueurs j ON j.joueur_id = f.joueur_id
        JOIN public.dim_equipes e ON e.equipe_id = f.equipe_id
        WHERE f.saison_id = ${saison} AND j.valeur_marchande IS NOT NULL AND e.team_id_ss IS NOT NULL
        GROUP BY f.ligue_id, e.team_id_ss
      ) t WHERE rang <= ${GRANDS_CLUBS}::int
    `,
  ]);
  const jeunes = lus.filter((j) => !deja.includes(j.joueur_id));
  const matchs = await getProchainsMatchs(jeunes.slice(0, SUIVIS).map((j) => j.joueur_id), 1);
  const formes = new Map(notes.map((n) => [n.joueur_id, n.forme]));
  const grands = new Set(clubs.map((c) => Number(c.club)));
  const limite = new Date(maintenant);
  limite.setUTCMonth(limite.getUTCMonth() + MOIS_CONTRAT);
  const [auj, fin] = [new Date(maintenant).toISOString().slice(0, 10), limite.toISOString().slice(0, 10)];

  const listes: { sujet: Sujet; titre: string; joueurs: Jeune[]; raison: (j: Jeune) => string }[] = [
    {
      sujet: "forme",
      titre: "En forme",
      joueurs: jeunes.filter((j) => formes.has(j.joueur_id)).sort((a, b) => formes.get(b.joueur_id)! - formes.get(a.joueur_id)!),
      raison: (j) => `${note(formes.get(j.joueur_id)!)} de moyenne sur ses derniers matchs`,
    },
    {
      sujet: "affaire",
      titre: "Sous-coté",
      joueurs: bonnesAffaires(jeunes),
      raison: (j) => `${euros(j.valeur_marchande)}, contre ${euros((j as Jeune & { reference: number }).reference)} pour ceux de son niveau`,
    },
    {
      sujet: "remplacants",
      titre: "Contrat bientôt fini",
      joueurs: jeunes.filter((j) => j.fin_contrat !== null && j.fin_contrat >= auj && j.fin_contrat <= fin),
      raison: (j) => `sous contrat jusqu'en ${moisAnnee(j.fin_contrat!, "fr")} : par qui le remplacer ?`,
    },
    {
      sujet: "match",
      titre: "Gros match à venir",
      joueurs: jeunes.filter((j) => {
        const m = matchs.find((x) => x.joueur_id === j.joueur_id);
        return m !== undefined && m.debut - maintenant < SEMAINE && grands.has(Number(m.adversaire_id)) && grands.has(Number(j.club));
      }),
      raison: (j) => {
        const m = matchs.find((x) => x.joueur_id === j.joueur_id)!;
        return `${jourLong(m.debut)}, contre ${m.adversaire}`;
      },
    },
    { sujet: "profil", titre: "Parmi les meilleurs", joueurs: jeunes, raison: (j) => `Score Pépite de ${Math.round(j.score)}` },
  ];

  const semaine = Math.floor(maintenant / SEMAINE);
  const pris = new Set<number>();
  return listes.flatMap(({ sujet, titre, joueurs, raison }) => {
    const libres = joueurs.filter((j) => !pris.has(j.joueur_id)).slice(0, ROTATION);
    if (libres.length === 0) return [];
    const j = libres[semaine % libres.length];
    pris.add(j.joueur_id);
    return [{ id: j.joueur_id, nom: j.joueur, age: j.age, equipe: j.equipe, poste: j.poste_id, titre, raison: raison(j), sujet }];
  });
}
