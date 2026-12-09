import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jesse Pratt Ministries",
    short_name: "Jesse Pratt",
    description:
      "Official app for Jesse Pratt Ministries — Concert 2026 tickets, music streams, ministry hub, live chat, and JPM Blog.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#021024",
    theme_color: "#021024",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
