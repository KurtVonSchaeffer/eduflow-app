import "server-only";
import { refresh, revalidatePath as nextRevalidatePath } from "next/cache";

/**
 * `revalidatePath`, plus `refresh()` so the caller's current page re-renders. Under `next start`,
 * revalidatePath alone sometimes left the page the action was called from showing old data.
 * Server Actions only: `refresh()` throws anywhere else.
 */
export function revalidatePath(path: string, type?: "layout" | "page") {
  nextRevalidatePath(path, type);
  if (!process.env.EDUFLOW_NO_REFRESH) refresh();
}
