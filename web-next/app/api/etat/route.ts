import { getAgeDonnees } from "@/lib/queries/suivi";

// Lu une fois par jour par .github/workflows/surveillance.yml. Ne dit que
// depuis combien d'heures les Scores ont été recalculés.
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ heures: await getAgeDonnees() }, { headers: { "Cache-Control": "public, s-maxage=600" } });
}
