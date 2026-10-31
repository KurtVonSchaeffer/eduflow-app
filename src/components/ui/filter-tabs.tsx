import Link from "next/link";
import { cn } from "@/lib/cn";

/** Pill links for switching a list's filter; the current one is marked aria-current. */
export function FilterTabs({ label, items }: { label: string; items: { href: string; label: string; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4">
      <ul className="flex w-max gap-2">
        {items.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              aria-current={t.active ? "page" : undefined}
              className={cn(
                "inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold whitespace-nowrap transition",
                t.active ? "bg-ink text-white" : "bg-surface text-ink-muted shadow-card hover:text-ink",
              )}
            >
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
