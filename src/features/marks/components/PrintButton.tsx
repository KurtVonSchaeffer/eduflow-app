"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";

export function PrintButton() {
  const t = useT();
  return (
    <Button type="button" variant="soft" onClick={() => window.print()} className="self-start print:hidden">
      <Printer aria-hidden className="size-4" />
      {t("Print or save as PDF")}
    </Button>
  );
}
