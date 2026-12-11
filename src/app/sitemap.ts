import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

// Built per request: the site address is only set at runtime on Vercel previews.
export const dynamic = "force-dynamic";

const PUBLIC_PAGES = ["/", "/security", "/demo", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  const site = publicEnv().NEXT_PUBLIC_SITE_URL;
  return PUBLIC_PAGES.map((path) => ({ url: new URL(path, site).toString() }));
}
