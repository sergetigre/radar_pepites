import type { MetadataRoute } from "next";

// Rend le site installable sur l'écran d'accueil d'un téléphone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RadarPépites",
    short_name: "RadarPépites",
    description: "Les meilleurs joueurs de 23 ans et moins de 10 championnats européens",
    start_url: "/",
    display: "standalone",
    background_color: "#0a1536",
    theme_color: "#0a1536",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
