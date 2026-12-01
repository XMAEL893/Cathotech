import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CATHOTech · Suivi pastoral",
    short_name: "CATHOTech",
    description: "Demandes de messe, plannings, CEB et mouvements de la paroisse.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f4ef",
    theme_color: "#1e3a6e",
    lang: "fr",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
