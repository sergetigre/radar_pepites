import { NextRequest, NextResponse } from "next/server";
import { lireIds } from "@/lib/liste";
import { getJoueursListe } from "@/lib/queries/liste";

// Joueurs de « Ma liste », dont les identifiants sont dans le navigateur.
export async function GET(req: NextRequest) {
  return NextResponse.json(await getJoueursListe(lireIds(req.nextUrl.searchParams.get("ids"))));
}
