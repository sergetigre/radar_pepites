import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { arreter, lancer, operationEnCours } from "@/lib/operations";
import { estOperation } from "@/lib/pipelineConfig";

export const runtime = "nodejs";

const refus = (message: string, status: number) => Response.json({ message }, { status });

export async function POST(req: NextRequest) {
  const { operation, toutesSaisons, suite } = (await req.json()) as Record<string, unknown>;
  if (!estOperation(operation)) return refus("Étape inconnue.", 400);

  // Deux étapes à la fois écriraient dans les mêmes tables. La mise à jour de
  // 7 h tourne hors de cette page : seule la base la connaît.
  const actives = await sql`
    SELECT step FROM public.pipeline_runs
    WHERE status = 'running' AND started_at > NOW() - INTERVAL '4 hours' LIMIT 1
  `;
  if (operationEnCours() || actives.length > 0) return refus("Une étape tourne déjà. Attends sa fin ou arrête-la.", 409);

  lancer(operation, { toutesSaisons: toutesSaisons === true, suite: suite === true });
  return Response.json({ lance: true }, { status: 202 });
}

/** Arrête l'opération. Si elle a été lancée ailleurs, ou avant un redémarrage
 *  de cet outil, on ne peut que libérer la ligne restée « en cours ». */
export async function DELETE() {
  if (operationEnCours() && !(await arreter())) return refus("Le programme ne s'est pas arrêté. Réessaie.", 500);
  await sql`
    UPDATE public.pipeline_runs
    SET status = 'stopped', finished_at = NOW(), error = 'Étape arrêtée manuellement.'
    WHERE status = 'running'
  `;
  return Response.json({ arrete: true });
}
