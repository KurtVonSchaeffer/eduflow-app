"use client";

import { PortalError } from "@/components/shell/portal-states";

export default function PortalErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PortalError home="/parent/dashboard" reset={reset} />;
}
