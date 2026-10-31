const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Mirror of the SQL normalisation: uppercase, strip everything but letters/digits. */
export function normalizeLinkCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Cheap pre-check: PREFIX (2-5 letters) + 6 alphabet chars, total 8-11. */
export function isPlausibleLinkCode(input: string): boolean {
  const n = normalizeLinkCode(input);
  if (n.length < 8 || n.length > 11) return false;
  const body = n.slice(-6);
  const prefix = n.slice(0, -6);
  return /^[A-Z]{2,5}$/.test(prefix) && [...body].every((c) => ALPHABET.includes(c));
}

/** The only message shown for any link-code failure (no hint whether a code exists). */
export const INVALID_LINK_CODE = "Invalid or expired link code.";
