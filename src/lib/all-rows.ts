// Ids are null only in the types of views.
export const PAGE = 1000; // PostgREST returns at most this many rows at once

const FIRST_ID = "00000000-0000-0000-0000-000000000000";

/** Every row of a query ordered by id, so a long record is never cut short. Each page starts after the last id read, so a row added meanwhile can't repeat one. */
export async function allRows<T extends { id: string | null }>(page: (after: string) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let after = FIRST_ID; ; after = rows[rows.length - 1].id!) {
    const { data, error } = await page(after);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}
