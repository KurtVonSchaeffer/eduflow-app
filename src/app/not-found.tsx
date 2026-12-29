import type { Metadata } from "next";
import { SiteNotFound } from "@/components/shell/portal-states";

export const metadata: Metadata = { title: "Page not found | EduFlow" };

export default function SiteNotFoundPage() {
  return <SiteNotFound />;
}
