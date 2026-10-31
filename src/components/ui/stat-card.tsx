import Link from "next/link";
import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";
import { gradientBg } from "./tone-classes";

export function StatCard({ tone, label, value, href, testId }: { tone: Tone; label: string; value: number | string; href?: string; testId?: string }) {
  const body = (
    <>
      <span className="text-sm font-medium text-ink/75">{label}</span>
      <span className="font-headline text-3xl font-extrabold text-ink" data-testid={testId}>{value}</span>
    </>
  );
  const classes = cn("flex min-h-28 flex-col justify-between gap-3 rounded-card p-5", gradientBg[tone]);
  return href ? (
    <Link href={href} className={cn(classes, "transition hover:-translate-y-0.5 hover:shadow-card")}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}
