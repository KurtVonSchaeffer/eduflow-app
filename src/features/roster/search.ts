/** Escape LIKE/ILIKE wildcards (`%`, `_`) and the escape character so user input matches literally. */
export function escapeIlike(input: string): string {
  return input.replace(/[\\%_]/g, (c) => `\\${c}`);
}
