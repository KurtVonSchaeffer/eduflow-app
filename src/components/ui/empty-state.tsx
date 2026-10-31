import type { ReactNode } from "react";
import { Illustration, type IllustrationName } from "./illustration";

export function EmptyState({ illustration, title, body, action }: { illustration: IllustrationName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface px-6 py-10 text-center shadow-card">
      <Illustration name={illustration} size={112} className="size-24" />
      <h2 className="font-headline text-lg font-bold text-ink">{title}</h2>
      {body && <p className="max-w-sm text-sm text-ink-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
