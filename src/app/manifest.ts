import type { MetadataRoute } from "next";

/** Lets people add EduFlow to their home screen (iPhones need this for notifications). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EduFlow",
    short_name: "EduFlow",
    description: "School-to-home communication your staff can trust.",
    start_url: "/auth/login", // sends signed-in people on to their own home page
    display: "standalone",
    background_color: "#F6F7F9",
    theme_color: "#F6F7F9",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
