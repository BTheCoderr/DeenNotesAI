import type { MetadataRoute } from "next";

import { SITE_DESCRIPTION } from "@/lib/site";

/** PWA manifest — standalone shell; `/app` default entry when installed. */

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "DeenNotes AI",
    short_name: "DeenNotes",
    description:
      SITE_DESCRIPTION,
    lang: "en",
    dir: "ltr",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#FBF7EC",
    theme_color: "#0B4634",
    categories: ["lifestyle", "education", "productivity"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/brand/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
