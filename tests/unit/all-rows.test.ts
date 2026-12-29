import { expect, it } from "vitest";
import { allRows, PAGE } from "@/lib/all-rows";

const ids = Array.from({ length: PAGE + 1 }, (_, i) => ({ id: String(i).padStart(36, "0") }));
const pageOf = async (after: string) => ({ data: ids.filter((r) => r.id > after).slice(0, PAGE), error: null });

it("returns the row after a full page too", async () => {
  expect(await allRows(pageOf)).toEqual(ids);
});

it("throws rather than returning part of the rows", async () => {
  let pages = 0;
  await expect(allRows(async (after) => (pages++ === 0 ? pageOf(after) : { data: null, error: new Error("down") }))).rejects.toThrow("down");
});
