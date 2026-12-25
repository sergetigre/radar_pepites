import type { NextConfig } from "next";

// Turbopack désactivé : une politique Windows Application Control bloque le
// binding natif @next/swc-win32-x64-msvc sur cette machine, et Turbopack
// n'a pas de repli WASM (contrairement au compilateur Webpack classique).
// Voir package.json ("dev"/"build" passent --webpack).
const nextConfig: NextConfig = {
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
