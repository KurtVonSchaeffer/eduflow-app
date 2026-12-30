import { english, type Translator } from "@/lib/i18n";

/** The largest single amount the database accepts: R 1 000 000. */
export const MAX_CENTS = 100_000_000;

/** "1500", "R 1 500.50" or "1,500.00" as cents; null when it isn't an amount above zero. */
export function parseRand(input: string): number | null {
  const m = /^R?\s*(\d{1,3}(?:[\s,]\d{3})+|\d{1,9})(?:[.,](\d{1,2}))?$/i.exec(input.trim());
  if (!m) return null;
  const cents = Number(m[1].replace(/\D/g, "")) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

/** 150050 as "R 1 500.50" (with non-breaking spaces). */
export function formatRand(cents: number): string {
  const [rand, rest] = (Math.abs(cents) / 100).toFixed(2).split(".");
  return `${cents < 0 ? "-" : ""}R\u00a0${rand.replace(/\B(?=(\d{3})+$)/g, "\u00a0")}.${rest}`;
}

/** "R 800.00 owing", "Paid up" or "R 50.00 in credit". */
export function balanceLabel(cents: number, t: Translator = english): string {
  if (cents === 0) return t("Paid up");
  const amount = formatRand(Math.abs(cents));
  return cents > 0 ? t("{amount} owing", { amount }) : t("{amount} in credit", { amount });
}
