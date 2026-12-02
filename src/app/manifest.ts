import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Garden Restaurant Ops",
    short_name: "Garden Ops",
    description:
      "Garden Restaurant cafe ops — Owner, Staff, Kitchen, Cashier. Kathmandu.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f2f5ef",
    theme_color: "#f2f5ef",
    categories: ["business", "food", "productivity"],
    icons: [
      {
        // v2 paths bust OS / SW caches of the old flat green placeholder.
        src: "/icons/v2/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/v2/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/v2/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
