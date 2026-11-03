import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";
import { softBg } from "./tone-classes";

type ChipTone = Tone | "neutral" | "danger" | "success";

const toneClass: Record<ChipTone, string> = {
  ...softBg,
  neutral: "bg-surface-muted text-ink-muted",
  danger: "bg-danger-soft text-danger",
  success: "bg-success-soft text-success",
};

export function Chip({ tone = "neutral", icon: Icon, title, className, children }: { tone?: ChipTone; icon?: LucideIcon; title?: string; className?: string; children: ReactNode }) {
  const fullText = title ?? (typeof children === "string" ? children : undefined);
  return (
    <span
      title={fullText}
      className={cn("inline-flex h-7 max-w-full items-center gap-1.5 rounded-full px-3 text-xs font-semibold", toneClass[tone], className)}
    >
      {Icon && <Icon aria-hidden className="size-3.5 shrink-0" />}
      <span className="truncate">{children}</span>
    </span>
  );
}
