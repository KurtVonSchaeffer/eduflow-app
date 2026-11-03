import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";
import { gradientBg } from "./tone-classes";

export function StatCard({ tone, label, value, href, testId }: { tone: Tone; label: string; value: number | string; href?: string; testId?: string }) {
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-ink/75">{label}</span>
        {href && (
          <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform duration-150 group-hover:rotate-45">
            <ArrowUpRight className="size-4" />
          </span>
        )}
      </span>
      <span className="font-headline text-4xl leading-none font-extrabold tracking-[-0.03em] text-ink tabular-nums sm:text-5xl" data-testid={testId}>{value}</span>
    </>
  );
  const classes = cn("group relative flex min-h-36 flex-col justify-between gap-4 overflow-hidden rounded-card p-5", gradientBg[tone]);
  return href ? (
    <Link href={href} className={cn(classes, "transition duration-150 hover:-translate-y-0.5 hover:shadow-card active:scale-[0.98]")}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}
