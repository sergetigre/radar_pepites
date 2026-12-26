import { sql } from "@/lib/db";
import { derniereOperation } from "@/lib/operations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// pipeline_runs enregistre l'heure de la base sans dire laquelle (UTC sur
// Neon). AT TIME ZONE la précise, sinon la page se trompait d'une ou deux heures.
export async function GET() {
  const [runs, succes, ligues] = await Promise.all([
    sql`
      SELECT run_id, step, status, error,
             started_at  AT TIME ZONE current_setting('TimeZone') AS started_at,
             finished_at AT TIME ZONE current_setting('TimeZone') AS finished_at
      FROM public.pipeline_runs
      WHERE started_at > NOW() - INTERVAL '30 days'
      ORDER BY run_id DESC LIMIT 400
    `,
    sql`
      SELECT DISTINCT ON (step) run_id, step, status, error,
             started_at  AT TIME ZONE current_setting('TimeZone') AS started_at,
             finished_at AT TIME ZONE current_setting('TimeZone') AS finished_at
      FROM public.pipeline_runs WHERE status = 'success'
      ORDER BY step, run_id DESC
    `,
    // Par championnat : joueurs, joueurs notés, et combien ont rejoué entre
    // les deux dernières collectes.
    sql`
      WITH saison AS (SELECT MAX(saison_id) AS id FROM public.fact_saison),
      dates AS (
        SELECT collecte_le, ROW_NUMBER() OVER (ORDER BY collecte_le DESC) AS n
        FROM (SELECT DISTINCT collecte_le FROM public.fact_saison_historique, saison WHERE saison_id = saison.id) d
      ),
      actifs AS (
        SELECT h.ligue_id, COUNT(*)::int AS actifs
        FROM public.fact_saison_historique h
        JOIN saison ON h.saison_id = saison.id
        JOIN dates d ON d.collecte_le = h.collecte_le AND d.n = 1
        LEFT JOIN public.fact_saison_historique a
          ON a.joueur_id = h.joueur_id AND a.saison_id = h.saison_id
         AND a.collecte_le = (SELECT collecte_le FROM dates WHERE n = 2)
        WHERE h.minutes > COALESCE(a.minutes, 0)
        GROUP BY h.ligue_id
      )
      SELECT l.nom_complet AS ligue, COUNT(*)::int AS joueurs,
             COUNT(f.score_pepite)::int AS notes, COALESCE(MAX(a.actifs), 0)::int AS actifs,
             saison.id AS saison, (SELECT to_char(collecte_le, 'YYYY-MM-DD') FROM dates WHERE n = 2) AS depuis
      FROM public.fact_saison f
      JOIN saison ON f.saison_id = saison.id
      JOIN public.dim_ligues l ON l.ligue_id = f.ligue_id
      LEFT JOIN actifs a ON a.ligue_id = f.ligue_id
      GROUP BY l.nom_complet, l.rang_projet, saison.id
      ORDER BY l.rang_projet
    `,
  ]);
  const op = derniereOperation();
  return Response.json({
    runs, succes, ligues,
    operation: op ? { nom: op.operation, debut: op.debut, journal: op.journal, code: op.code } : null,
  });
}
