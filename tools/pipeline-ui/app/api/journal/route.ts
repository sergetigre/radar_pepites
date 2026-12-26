import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";

/** Les dernières lignes écrites par une étape passée. */
export async function GET(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get("run"));
  if (!Number.isSafeInteger(id) || id <= 0) return Response.json({ message: "Numéro invalide." }, { status: 400 });
  const lignes = await sql`SELECT log_tail FROM public.pipeline_runs WHERE run_id = ${id}`;
  return Response.json({ journal: lignes[0]?.log_tail ?? "" });
}
