import Link from "next/link";
import { cn } from "@/lib/cn";

/** Pill links for switching a list's filter; the current one is marked aria-current. */
export function FilterTabs({ label, items }: { label: string; items: { href: string; label: string; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4">
      <div className="flex w-max gap-2">
        {items.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            prefetch={false}
            aria-current={t.active ? "page" : undefined}
            className={cn(
              "inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold whitespace-nowrap transition",
              t.active ? "bg-ink text-white" : "bg-surface text-ink-muted shadow-card hover:text-ink",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
