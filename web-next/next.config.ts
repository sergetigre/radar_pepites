import type { NextConfig } from "next";

// Turbopack désactivé : une politique Windows Application Control bloque le
// binding natif @next/swc-win32-x64-msvc sur cette machine, et Turbopack
// n'a pas de repli WASM (contrairement au compilateur Webpack classique).
// Voir package.json ("dev"/"build" passent --webpack).
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Polices lues par le générateur d'images, à joindre au déploiement.
  outputFileTracingIncludes: { "/api/*-image": ["./assets/*.ttf"], "/suivi/studio/*": ["./assets/*.ttf"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Pas d'affichage du site dans la page d'un autre site.
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // Les données changent une fois par jour : une même demande répétée
        // est servie par le cache de Vercel, sans rappeler la base.
        source: "/api/(search|recherche|fiche-image|equipe-image|comparaison-image|semaine-image|vedette-image)/:path*",
        headers: [{ key: "Cache-Control", value: "public, s-maxage=600, stale-while-revalidate=3600" }],
      },
    ];
  },
  // Anciennes adresses (avant la refonte) : les liens déjà partagés restent
  // valables. Next.js recopie les paramètres d'URL vers la destination.
  async redirects() {
    return [
      { source: "/championnats", destination: "/", permanent: false },
      { source: "/explorer", destination: "/recherche", permanent: false },
      { source: "/classement-gk", destination: "/recherche?postes=GK", permanent: false },
      { source: "/progression", destination: "/radar-joueur?vue=progression", permanent: false },
      { source: "/progression-gk", destination: "/radar-gk?vue=progression", permanent: false },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.sofascore.com",
        pathname: "/api/v1/**",
      },
    ],
  },
};

export default nextConfig;
