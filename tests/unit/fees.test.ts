import { describe, expect, it } from "vitest";
import { balanceLabel, formatRand, parseRand } from "@/features/fees/money";
import { chargeSchema, entrySchema } from "@/features/fees/schemas";

const plain = (s: string) => s.replace(/\u00a0/g, " ");

describe("parseRand", () => {
  it.each([
    ["1500", 150000],
    ["R 1 500.50", 150050],
    ["R1\u00a0500", 150000],
    ["1,500.00", 150000],
    ["1,500", 150000],
    ["1500,5", 150050],
    ["0.05", 5],
    ["1000000", 100_000_000],
  ])("reads %s", (input, cents) => expect(parseRand(input)).toBe(cents));

  it.each(["", "0", "-5", "abc", "1.234", "15 00", "1e5", "1000000.01", "999999999"])("refuses %s", (input) => expect(parseRand(input)).toBeNull());
});

describe("showing money", () => {
  it("groups thousands", () => {
    expect(plain(formatRand(123456789))).toBe("R 1 234 567.89");
    expect(plain(formatRand(-5))).toBe("-R 0.05");
  });
  it("says who owes whom", () => {
    expect(plain(balanceLabel(80000))).toBe("R 800.00 owing");
    expect(balanceLabel(0)).toBe("Paid up");
    expect(plain(balanceLabel(-5000))).toBe("R 50.00 in credit");
  });
});

describe("one line on an account", () => {
  const entry = { kind: "payment", amount: "100", date: "2027-01-20", description: " " };
  it("counts payments and discounts against what is owed", () => {
    expect(entrySchema.parse(entry)).toEqual({ amountCents: -10000, description: "Payment", date: "2027-01-20", dueDate: null });
    expect(entrySchema.parse({ ...entry, kind: "discount", dueDate: "2027-02-01" })).toMatchObject({ amountCents: -10000, dueDate: null });
    expect(entrySchema.parse({ ...entry, kind: "discount" }).amountCents).toBe(-10000);
    expect(entrySchema.parse({ ...entry, kind: "charge", description: "Lost book", dueDate: "2027-01-20" })).toMatchObject({ amountCents: 10000, description: "Lost book", dueDate: "2027-01-20" });
  });
  it("refuses unknown kinds, bad amounts and dates that don't exist", () => {
    for (const bad of [{ kind: "refund" }, { kind: "charge" }, { kind: "charge", dueDate: "2027-01-19" }, { amount: "lots" }, { date: "2027-02-30" }]) {
      expect(entrySchema.safeParse({ ...entry, ...bad }).success).toBe(false);
    }
  });
});

describe("charging a group", () => {
  const charge = { audience: "school", description: "Term 1", amount: "1500", date: "2027-01-15", dueDate: "2027-01-31" };
  const classId = "5b0c4f0e-3c66-4a35-9a51-0d3a7f1f2b11";
  it("keeps only the target that applies", () => {
    expect(chargeSchema.parse({ ...charge, grade: "4", classId })).toMatchObject({ grade: null, classId: null, amount: 150000 });
    expect(chargeSchema.parse({ ...charge, audience: "grade", grade: "0" })).toMatchObject({ grade: 0, classId: null });
    expect(chargeSchema.parse({ ...charge, audience: "class", classId })).toMatchObject({ grade: null, classId });
  });
  it("needs a real grade or class when one is chosen, and a description", () => {
    for (const bad of [{ audience: "grade" }, { audience: "grade", grade: "13" }, { audience: "class", classId: "4A" }, { description: " " }, { dueDate: "" }, { dueDate: "2027-01-14" }]) {
      expect(chargeSchema.safeParse({ ...charge, ...bad }).success).toBe(false);
    }
  });
});
