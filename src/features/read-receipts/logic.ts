import { plural } from "@/lib/format";
import { english, type Translator } from "@/lib/i18n";

/** Ids from `ids` that are not in `readIds`, in their original order (duplicates dropped). */
export function unreadIds(ids: readonly string[], readIds: Iterable<string>): string[] {
  const read = new Set(readIds);
  const out: string[] = [];
  for (const id of ids) {
    if (!read.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

/** Split ids into chunks so `in (...)` filters stay well inside URL limits. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  if (size < 1) throw new Error("chunk size must be at least 1");
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** "1 new update", "3 new updates"; null when there are none. */
export function newUpdatesLabel(count: number, t: Translator = english): string | null {
  if (count <= 0) return null;
  return count === 1 ? t("1 new update") : t("{count} new updates", { count });
}

export type ParentRead = { parentId: string; fullName: string; readAt: string | null };

/** "Read by 1 of 2 parents"; "No parents linked yet" when the learner has no linked parents. */
export function readByLabel(reads: readonly ParentRead[]): string {
  if (reads.length === 0) return "No parents linked yet";
  const read = reads.filter((r) => r.readAt !== null).length;
  return `Read by ${read} of ${plural(reads.length, "parent")}`;
}

/** "Seen by 1 parent", "Seen by 3 parents", "Not seen by parents yet". */
export function seenByLabel(parents: number): string {
  return parents > 0 ? `Seen by ${plural(parents, "parent")}` : "Not seen by parents yet";
}
