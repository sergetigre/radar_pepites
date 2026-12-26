import { NextRequest, NextResponse } from "next/server";
import { chercherClubs, chercherPartout } from "@/lib/queries/search";

// Recherche de l'en-tête (seuil 2 caractères)
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json([]);
  const [clubs, joueurs] = await Promise.all([chercherClubs(q), chercherPartout(q)]);
  return NextResponse.json([...clubs, ...joueurs]);
}
