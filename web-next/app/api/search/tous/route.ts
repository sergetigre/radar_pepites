import { NextRequest, NextResponse } from "next/server";
import { chercherPartout } from "@/lib/queries/search";

// Recherche de l'en-tête (seuil 2 caractères)
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json([]);
  return NextResponse.json(await chercherPartout(q));
}
