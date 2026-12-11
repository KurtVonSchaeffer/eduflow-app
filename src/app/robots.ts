import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const site = publicEnv().NEXT_PUBLIC_SITE_URL;
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/teacher", "/parent", "/super-admin", "/auth", "/attachments", "/dev"],
    },
    sitemap: new URL("/sitemap.xml", site).toString(),
  };
}
