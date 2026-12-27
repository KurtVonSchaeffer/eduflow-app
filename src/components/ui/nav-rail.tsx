"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { isActive, navIcons, type NavItem } from "./nav-types";
import { useT } from "@/lib/i18n/client";

/** Slim vertical navigation for parent and teacher portals from `md`. */
export function NavRail({ items }: { items: NavItem[] }) {
  const t = useT();
  const pathname = usePathname();
  return (
    <nav aria-label={t("Primary")} className="fixed top-24 left-4 z-30 hidden md:block">
      <ul className="flex flex-col gap-1 rounded-[2rem] bg-surface p-2 shadow-card">
        {items.map(({ label, href, icon, badge, exact }) => {
          const Icon = navIcons[icon];
          const active = isActive(pathname, href, exact);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={badge ? `${label} (${badge})` : undefined}
                className={cn(
                  "relative flex w-16 flex-col items-center gap-1 rounded-3xl py-2.5 text-center text-[11px] font-semibold transition",
                  active ? "bg-ink text-white" : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                <Icon aria-hidden className="size-5" />
                {label}
                {!!badge && <span className="absolute top-2 right-3 size-2 rounded-full bg-rose-ink" aria-hidden />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
