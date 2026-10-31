import type { Tone } from "@/styles/tokens";

/** Static class maps so Tailwind can see every tone class. */
export const gradientBg: Record<Tone, string> = {
  mint: "bg-gradient-to-br from-mint-from to-mint-to",
  rose: "bg-gradient-to-br from-rose-from to-rose-to",
  peach: "bg-gradient-to-br from-peach-from to-peach-to",
  lavender: "bg-gradient-to-br from-lavender-from to-lavender-to",
  sky: "bg-gradient-to-br from-sky-from to-sky-to",
};

export const softBg: Record<Tone, string> = {
  mint: "bg-mint-from text-mint-ink",
  rose: "bg-rose-from text-rose-ink",
  peach: "bg-peach-from text-peach-ink",
  lavender: "bg-lavender-from text-lavender-ink",
  sky: "bg-sky-from text-sky-ink",
};

export const accentText: Record<Tone, string> = {
  mint: "text-mint-ink",
  rose: "text-rose-ink",
  peach: "text-peach-ink",
  lavender: "text-lavender-ink",
  sky: "text-sky-ink",
};
