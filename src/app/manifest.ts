import type { MetadataRoute } from "next";

/** Web app manifest: makes the site installable as "Eco Digital Hub" on Android and iPhone (and the basis of the Play Store app). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Eco Digital Hub",
    short_name: "Eco Hub",
    description: "Freelancing marketplace connecting African talent with global opportunities.",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    background_color: "#102A43",
    theme_color: "#087C69",
    lang: "en",
    dir: "ltr",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    screenshots: [
      { src: "/icons/screen-home.png", sizes: "412x915", type: "image/png", form_factor: "narrow", label: "Find talent and work" },
      { src: "/icons/screen-app.png", sizes: "412x915", type: "image/png", form_factor: "narrow", label: "Install the app" },
      { src: "/icons/screen-wide.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "Eco Digital Hub home" },
    ],
    shortcuts: [
      { name: "Find work", url: "/jobs?source=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Find talent", url: "/freelancers?source=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Messages", url: "/messages?source=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Dashboard", url: "/dashboard?source=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
