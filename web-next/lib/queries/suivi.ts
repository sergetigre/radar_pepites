import { query } from "@/lib/db";
import { ETAPES, type Run } from "@/lib/suivi";

/** Passages des 30 derniers jours et dernier succès de chaque étape. Les
 *  messages d'erreur et les journaux restent dans l'outil local : cette page
 *  est publique. pipeline_runs enregistre l'heure de la base sans dire
 *  laquelle, d'où AT TIME ZONE. */
export async function getSuivi(): Promise<{ runs: Run[]; succes: Run[]; maintenant: number }> {
  const etapes = [...ETAPES];
  const [runs, succes] = await Promise.all([
    query<Run>`
      SELECT run_id AS id, step AS etape, status AS statut,
             (EXTRACT(EPOCH FROM started_at  AT TIME ZONE current_setting('TimeZone')) * 1000)::float8 AS debut,
             (EXTRACT(EPOCH FROM finished_at AT TIME ZONE current_setting('TimeZone')) * 1000)::float8 AS fin
      FROM public.pipeline_runs
      WHERE started_at > NOW() - INTERVAL '30 days' AND step = ANY(${etapes}::text[])
      ORDER BY run_id DESC LIMIT 400
    `,
    query<Run>`
      SELECT DISTINCT ON (step) run_id AS id, step AS etape, status AS statut,
             (EXTRACT(EPOCH FROM started_at  AT TIME ZONE current_setting('TimeZone')) * 1000)::float8 AS debut,
             (EXTRACT(EPOCH FROM finished_at AT TIME ZONE current_setting('TimeZone')) * 1000)::float8 AS fin
      FROM public.pipeline_runs
      WHERE status = 'success' AND step = ANY(${etapes}::text[])
      ORDER BY step, run_id DESC
    `,
  ]);
  return { runs, succes, maintenant: Date.now() };
}
