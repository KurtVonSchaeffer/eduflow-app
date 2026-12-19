import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

// Built per request: the site address is only set at runtime on Vercel previews.
export const dynamic = "force-dynamic";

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
