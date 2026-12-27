import { expect, it } from "vitest";
import { homeworkSchema } from "@/features/homework/schemas";

const schema = homeworkSchema("2027-01-20");
const task = { title: " Maths, page 12 ", details: null, dueDate: "2027-01-20" };

it("accepts homework due today or later, with details left out", () => {
  expect(schema.parse(task)).toEqual({ title: "Maths, page 12", details: "", dueDate: "2027-01-20" });
});

it("refuses a missing title, a past date and a date that doesn't exist", () => {
  for (const bad of [{ title: " " }, { dueDate: "2027-01-19" }, { dueDate: "2027-02-30" }, { dueDate: null }]) {
    expect(schema.safeParse({ ...task, ...bad }).success).toBe(false);
  }
});
