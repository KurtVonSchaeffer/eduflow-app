import type { ReactNode } from "react";
import { Illustration, type IllustrationName } from "./illustration";

export function EmptyState({ illustration, title, body, action }: { illustration: IllustrationName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="relative isolate flex flex-col items-center gap-3 overflow-hidden rounded-hero bg-surface px-6 py-12 text-center shadow-card">
      <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 -z-10 size-72 -translate-x-1/2 rounded-full bg-lavender-from blur-3xl" />
      <Illustration name={illustration} size={160} eager className="size-32 drop-shadow-[0_18px_24px_rgb(14_17_22/0.16)]" />
      <h2 className="font-headline text-xl font-extrabold text-ink">{title}</h2>
      {body && <p className="max-w-sm text-sm text-ink-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
