import { query } from "@/lib/db";
import { ETAPES, type Demande, type Operation, type Run } from "@/lib/suivi";

/** Passages des 30 derniers jours et dernier succès de chaque étape. Les
 *  messages d'erreur et les journaux restent dans l'outil local. pipeline_runs enregistre l'heure de la base sans dire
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

/** Heures depuis le dernier calcul des Scores, la dernière étape indispensable
 *  d'une mise à jour. Null s'il n'y en a jamais eu. */
export async function getAgeDonnees(): Promise<number | null> {
  const [{ heures }] = await query<{ heures: number | null }>`
    SELECT ROUND(EXTRACT(EPOCH FROM LOCALTIMESTAMP - MAX(finished_at)) / 3600)::int AS heures
    FROM public.pipeline_runs WHERE step = 'score' AND status = 'success'
  `;
  return heures;
}

/** La dernière demande faite depuis le site, ou undefined tant que le PC n'a
 *  pas créé la table (tools/ecouter_site.ps1 pas encore installé). */
export async function getDemande(): Promise<Demande | null | undefined> {
  const [{ pret }] = await query<{ pret: boolean }>`
    SELECT to_regclass('public.demandes_alimentation') IS NOT NULL AS pret
  `;
  if (!pret) return undefined;
  const [demande] = await query<Demande>`
    SELECT operation, statut, arret, (EXTRACT(EPOCH FROM demandee_le) * 1000)::float8 AS demandee
    FROM public.demandes_alimentation ORDER BY demande_id DESC LIMIT 1
  `;
  return demande ?? null;
}

/** Sans effet si une demande ou une étape est déjà en cours. */
export async function demander(operation: Operation) {
  // PC éteint en pleine mise à jour et jamais rallumé : ne pas bloquer la suite.
  await query`
    UPDATE public.demandes_alimentation SET statut = 'arretee', finie_le = NOW()
    WHERE statut = 'encours' AND commencee_le < NOW() - INTERVAL '6 hours'
  `;
  await query`
    INSERT INTO public.demandes_alimentation (operation)
    SELECT ${operation}::text WHERE NOT EXISTS (
      SELECT 1 FROM public.pipeline_runs WHERE status = 'running' AND started_at > NOW() - INTERVAL '4 hours'
    )
    ON CONFLICT DO NOTHING
  `;
}

/** Annule la demande en attente, ou demande au PC d'arrêter celle qui tourne. */
export async function annulerDemande() {
  await query`
    UPDATE public.demandes_alimentation
    SET arret = TRUE,
        finie_le = CASE WHEN statut = 'attente' THEN NOW() END,
        statut = CASE WHEN statut = 'attente' THEN 'arretee' ELSE statut END
    WHERE statut IN ('attente', 'encours')
  `;
}
