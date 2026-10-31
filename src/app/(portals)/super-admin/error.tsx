"use client";

import { PortalError } from "@/components/shell/portal-states";

export default function PortalErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PortalError home="/super-admin/dashboard" reset={reset} />;
}
