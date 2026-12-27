import Link from "next/link";
import { TERMS, type Term } from "@/features/marks/logic";
import { cn } from "@/lib/cn";

/** Links to the same page for each term. */
export function TermTabs({ term, href }: { term: Term; href: string }) {
  return (
    <nav aria-label="Term" className="flex flex-wrap gap-2">
      {TERMS.map((t) => (
        <Link
          key={t}
          href={`${href}?term=${t}`}
          aria-current={t === term ? "page" : undefined}
          className={cn("inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold transition", t === term ? "bg-ink text-white" : "bg-surface text-ink shadow-card hover:bg-surface-muted")}
        >
          Term {t}
        </Link>
      ))}
    </nav>
  );
}
