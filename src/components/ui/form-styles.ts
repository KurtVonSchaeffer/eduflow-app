/** Shared Tailwind classes for the portal forms. */
export const fieldClass =
  "w-full bg-[#f2f4f6] border-none rounded-lg px-4 py-3 text-sm text-on-surface focus:ring-1 focus:ring-black/20 focus:bg-white";
export const labelClass = "block text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider mb-2";
export const primaryButtonClass =
  "bg-gradient-to-br from-black to-[#131b2e] disabled:opacity-70 text-white font-headline font-bold py-3 px-6 rounded-xl";
export const linkButtonClass = "text-xs font-bold uppercase tracking-wider text-primary hover:underline disabled:opacity-50";
export const cardClass = "bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-6";

export function firstError(state: { ok: boolean; error?: string; fieldErrors?: Record<string, string[]> } | null) {
  if (!state || state.ok) return null;
  return (state.fieldErrors ? Object.values(state.fieldErrors)[0]?.[0] : undefined) ?? state.error ?? null;
}
