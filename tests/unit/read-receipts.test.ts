import { describe, expect, it } from "vitest";
import { chunk, newUpdatesLabel, readByLabel, seenByLabel, unreadIds } from "@/features/read-receipts/logic";

describe("unreadIds", () => {
  it("keeps the order of ids not yet read", () => {
    expect(unreadIds(["a", "b", "c", "d"], ["b", "d"])).toEqual(["a", "c"]);
  });
  it("is empty when everything is read or there is nothing", () => {
    expect(unreadIds(["a"], new Set(["a"]))).toEqual([]);
    expect(unreadIds([], ["a"])).toEqual([]);
  });
  it("drops duplicates", () => {
    expect(unreadIds(["a", "a", "b"], [])).toEqual(["a", "b"]);
  });
});

describe("chunk", () => {
  it("splits into groups of the given size", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
  });
  it("refuses a size below 1", () => {
    expect(() => chunk([1], 0)).toThrow();
  });
});

describe("labels", () => {
  it("new updates", () => {
    expect(newUpdatesLabel(0)).toBeNull();
    expect(newUpdatesLabel(1)).toBe("1 new update");
    expect(newUpdatesLabel(2)).toBe("2 new updates");
  });

  it("read by", () => {
    expect(readByLabel([])).toBe("No parents linked yet");
    expect(readByLabel([{ parentId: "p1", fullName: "A", readAt: null }])).toBe("Read by 0 of 1 parent");
    expect(
      readByLabel([
        { parentId: "p1", fullName: "A", readAt: "2026-11-01T08:00:00Z" },
        { parentId: "p2", fullName: "B", readAt: null },
      ]),
    ).toBe("Read by 1 of 2 parents");
  });

  it("seen by", () => {
    expect(seenByLabel(0)).toBe("Not seen by parents yet");
    expect(seenByLabel(1)).toBe("Seen by 1 parent");
    expect(seenByLabel(4)).toBe("Seen by 4 parents");
  });
});
