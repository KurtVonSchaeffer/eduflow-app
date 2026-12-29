"use client";

import { SiteError } from "@/components/shell/portal-states";

export default function SiteErrorPage({ retry }: { retry: () => void }) {
  return <SiteError retry={retry} />;
}
