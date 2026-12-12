import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Quanify",
    short_name: "Quanify",
    description: "A personal space to find out who you are, and stand on it.",
    start_url: "/",
    display: "standalone",
    background_color: "#060a0c",
    theme_color: "#060a0c",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
