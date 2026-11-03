import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";
import { softBg } from "./tone-classes";

const sizes = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg" };

export function initials(name: string): string {
  // First and last word ("Johannes van der Westhuizen" → "JW"); Array.from keeps emoji and accents whole.
  const words = name.trim().split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return picked.map((w) => (Array.from(w)[0] ?? "").toUpperCase()).join("");
}

const TONES: Tone[] = ["peach", "mint", "sky", "rose", "lavender"];

/** A stable colour per name, so the same person always gets the same avatar. */
export function toneFor(name: string): Tone {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) | 0;
  return TONES[Math.abs(h) % TONES.length];
}

/** Decorative by default — it usually sits beside the visible name. Pass `labelled` when the name isn't shown. */
export function Avatar({ name, tone, size = "md", labelled = false, className }: { name: string; tone?: Tone; size?: keyof typeof sizes; labelled?: boolean; className?: string }) {
  return (
    <span
      title={name}
      {...(labelled ? { role: "img", "aria-label": name } : { "aria-hidden": true })}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold ring-2 ring-surface", softBg[tone ?? toneFor(name)], sizes[size], className)}
    >
      <span aria-hidden>{initials(name)}</span>
    </span>
  );
}

export function AvatarStack({ names, max = 3 }: { names: string[]; max?: number }) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <span role="img" aria-label={names.join(", ")} className="flex -space-x-2">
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
