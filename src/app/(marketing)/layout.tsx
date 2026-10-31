import React from "react";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { getProfile } from "@/lib/auth";
import { contactEmail } from "@/lib/env";
import { roleHome } from "@/lib/routing";

export default async function MarketingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const profile = await getProfile();
  const dashboardHref = profile?.status === "active" ? roleHome(profile.role) : null;
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <a href="#main" className="sr-only z-[60] rounded-full bg-ink px-5 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
        Skip to main content
      </a>
      <SiteHeader dashboardHref={dashboardHref} />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">{children}</main>
      <SiteFooter contact={contactEmail()} />
    </div>
  );
}
