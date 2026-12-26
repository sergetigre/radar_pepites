import { query } from "@/lib/db";
import { getParam } from "@/lib/filters";
import { matchsCollectes } from "@/lib/queries/matchs";

export type PepiteSemaine = {
  joueur_id: number;
  joueur: string;
  poste_id: string;
  age: number;
  equipe: string;
  team_id_ss: number | null;
  player_id_ss: number | null;
  saison: string;
  score: number | null;
  valeur_marchande: number | null;
  minutes: number;
  note: number;
  buts: number;
  passes_dec: number;
  arrets: number;
  matchs: { id: number; adversaire: string; domicile: boolean; pour: number; contre: number }[];
};

export const MINUTES_SEMAINE = 60;
const SEMAINES = 12;
// Une semaine à peine entamée n'est pas proposée d'emblée.
const MATCHS_MINIMUM = 20;

/** Semaines du lundi au dimanche où des matchs ont été joués, la dernière d'abord. */
async function getSemaines(ligue: string | null): Promise<{ lundi: string; matchs: number }[]> {
  return query<{ lundi: string; matchs: number }>`
    SELECT date_trunc('week', debut AT TIME ZONE 'Europe/Paris')::date::text AS lundi, COUNT(*)::int AS matchs
    FROM public.matchs WHERE ${ligue}::text IS NULL OR ligue_id = ${ligue}::text
    GROUP BY 1 ORDER BY 1 DESC LIMIT ${SEMAINES}::int
  `;
}

/** Les jeunes les mieux notés d'une semaine : moyenne de leurs matchs,
 *  pondérée par le temps de jeu. */
async function getPepites(lundi: string, ligue: string | null, limite: number): Promise<PepiteSemaine[]> {
  return query<PepiteSemaine>`
    WITH joues AS (
      SELECT p.*, m.saison_id, m.debut, m.domicile, m.exterieur, m.buts_domicile, m.buts_exterieur
      FROM public.matchs_joueurs p JOIN public.matchs m ON m.match_id = p.match_id
      WHERE date_trunc('week', m.debut AT TIME ZONE 'Europe/Paris')::date = ${lundi}::date
        AND (${ligue}::text IS NULL OR m.ligue_id = ${ligue}::text) AND p.note IS NOT NULL
    ), bilan AS (
      SELECT joueur_id, saison_id AS saison, SUM(minutes)::int AS minutes, SUM(note * minutes) / SUM(minutes) AS note,
             SUM(buts)::int AS buts, SUM(passes_dec)::int AS passes_dec, SUM(arrets)::int AS arrets,
             json_agg(json_build_object(
               'id', match_id, 'domicile', a_domicile,
               'adversaire', CASE WHEN a_domicile THEN exterieur ELSE domicile END,
               'pour', CASE WHEN a_domicile THEN buts_domicile ELSE buts_exterieur END,
               'contre', CASE WHEN a_domicile THEN buts_exterieur ELSE buts_domicile END) ORDER BY debut) AS matchs
      FROM joues GROUP BY joueur_id, saison_id HAVING SUM(minutes) >= ${MINUTES_SEMAINE}::int
    )
    SELECT b.*, j.nom_complet AS joueur, f.poste_id, f.age, e.nom_complet AS equipe, e.team_id_ss, j.player_id_ss,
           f.score_pepite_corrige AS score, j.valeur_marchande
    FROM bilan b
    JOIN public.fact_saison f ON f.joueur_id = b.joueur_id AND f.saison_id = b.saison AND f.est_u23
    JOIN public.dim_joueurs j ON j.joueur_id = b.joueur_id
    JOIN public.dim_equipes e ON e.equipe_id = f.equipe_id
    ORDER BY b.note DESC, b.buts + b.passes_dec DESC, b.minutes DESC, b.joueur_id
    LIMIT ${limite}::int
  `;
}

/** La semaine décrite par une URL : page et image à partager lisent les mêmes. */
export async function semaineDemandee(sp: Record<string, string | string[] | undefined>, ligueIds: string[], limite: number) {
  const ligue = ligueIds.find((l) => l === getParam(sp, "ligue")) ?? null;
  const semaines = (await matchsCollectes()) ? await getSemaines(ligue) : [];
  const choisie =
    semaines.find((s) => s.lundi === getParam(sp, "du")) ??
    semaines.find((s) => s.matchs >= (ligue ? 1 : MATCHS_MINIMUM)) ??
    semaines[0];
  return {
    ligue,
    lundi: choisie?.lundi ?? null,
    semaines: semaines.map((s) => s.lundi),
    pepites: choisie ? await getPepites(choisie.lundi, ligue, limite) : [],
  };
}

/** « 21–27 déc. 2026 », dans la langue du site. */
export function periodeSemaine(lundi: string, locale: string): string {
  const debut = new Date(`${lundi}T00:00:00Z`);
  const fin = new Date(debut.getTime() + 6 * 86_400_000);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).formatRange(debut, fin);
}
