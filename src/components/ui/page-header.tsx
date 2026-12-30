"use client";

import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "./icon-button";
import { useT } from "@/lib/i18n/client";

export function PageHeader({ title, subtitle, backHref, actions }: { title: string; subtitle?: string; backHref?: string; actions?: ReactNode }) {
  const t = useT();
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
      {backHref && <span className="print:hidden"><IconButton href={backHref} label={t("Back")} icon={ArrowLeft} /></span>}
      <div className="min-w-0 flex-1">
        <h1 className="font-headline text-3xl font-extrabold tracking-[-0.02em] break-words text-ink sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
