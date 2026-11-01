import React from "react";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { SkipLink } from "@/components/ui/skip-link";
import { getProfile } from "@/lib/auth";
import { contactEmail } from "@/lib/env";
import { roleHome } from "@/lib/routing";

export default async function MarketingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const profile = await getProfile();
  const dashboardHref = profile?.status === "active" ? roleHome(profile.role) : null;
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <SkipLink />
      <SiteHeader dashboardHref={dashboardHref} />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">{children}</main>
      <SiteFooter contact={contactEmail()} />
    </div>
  );
}
