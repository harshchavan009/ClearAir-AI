import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ClearAir AI - Your Personal Clean-Air Assistant",
    short_name: "ClearAir AI",
    description:
      "Real-time air quality intelligence, daily routines, indoor clean-air coaching, and low-emission commute guidance.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F4EF",
    theme_color: "#1F5F8B",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
