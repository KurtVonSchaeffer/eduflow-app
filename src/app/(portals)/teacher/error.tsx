"use client";

import { PortalError } from "@/components/shell/portal-states";

export default function PortalErrorPage({ retry }: { retry: () => void }) {
  return <PortalError home="/teacher/dashboard" retry={retry} />;
}
