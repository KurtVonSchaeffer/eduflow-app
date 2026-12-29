"use client";

import { PortalError } from "@/components/shell/portal-states";

export default function PortalErrorPage({ retry }: { retry: () => void }) {
  return <PortalError home="/super-admin/dashboard" retry={retry} />;
}
