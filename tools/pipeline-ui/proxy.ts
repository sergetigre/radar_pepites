import { NextRequest, NextResponse } from "next/server";

const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

// Cet outil lance des programmes sur le PC : seule sa propre page peut lui
// parler, ni un autre appareil du réseau, ni un site ouvert dans le navigateur.
export function proxy(req: NextRequest) {
  const hote = req.headers.get("host") ?? "";
  const origine = req.headers.get("origin");
  const memeSite = origine === null ? req.method === "GET" : origine === `http://${hote}`;
  if (!LOCAL.test(hote) || !memeSite) return new NextResponse("Accès refusé", { status: 403 });
  return NextResponse.next();
}
