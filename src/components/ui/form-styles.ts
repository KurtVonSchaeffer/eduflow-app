/**
 * Class strings for feature forms that render native controls directly.
 * They match the kit (Field/Input/Button); prefer the kit components in new code.
 */
export const fieldClass =
  "w-full h-11 rounded-field bg-surface-muted px-4 text-[15px] text-ink placeholder:text-ink-muted/80 outline-none transition focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-ink [textarea&]:h-auto [textarea&]:py-3";
export const labelClass = "mb-1.5 block text-sm font-semibold text-ink";
export const primaryButtonClass =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[15px] font-semibold text-white transition hover:bg-ink/90 active:scale-[0.98] disabled:opacity-50";
export const linkButtonClass =
  "inline-flex min-h-9 items-center rounded-full px-3 text-sm font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink disabled:opacity-50";
export const cardClass = "rounded-card bg-surface p-5 shadow-card sm:p-6";

export function firstError(state: { ok: boolean; error?: string; fieldErrors?: Record<string, string[]> } | null) {
  if (!state || state.ok) return null;
  return (state.fieldErrors ? Object.values(state.fieldErrors)[0]?.[0] : undefined) ?? state.error ?? null;
}
