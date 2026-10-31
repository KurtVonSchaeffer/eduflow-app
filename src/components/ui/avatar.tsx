import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";
import { softBg } from "./tone-classes";

const sizes = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg" };

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export function Avatar({ name, tone = "lavender", size = "md", className }: { name: string; tone?: Tone; size?: keyof typeof sizes; className?: string }) {
  return (
    <span
      title={name}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold ring-2 ring-surface", softBg[tone], sizes[size], className)}
    >
      <span aria-hidden>{initials(name)}</span>
      <span className="sr-only">{name}</span>
    </span>
  );
}

export function AvatarStack({ names, max = 3 }: { names: string[]; max?: number }) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <span className="flex -space-x-2">
      {shown.map((n, i) => (
        <Avatar key={`${n}-${i}`} name={n} size="sm" tone={(["peach", "mint", "sky", "rose", "lavender"] as const)[i % 5]} />
      ))}
      {rest > 0 && (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-ink text-xs font-bold text-white ring-2 ring-surface">
          +{rest}
        </span>
      )}
    </span>
  );
}
