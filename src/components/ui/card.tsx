import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({
  title,
  as: Heading = "h2",
  actions,
  className,
  children,
}: {
  title?: string;
  as?: "h2" | "h3";
  actions?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section className={cn("rounded-card bg-surface p-5 shadow-card sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <Heading className="min-w-0 truncate font-headline text-lg font-extrabold text-ink" title={title}>{title}</Heading>}
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
