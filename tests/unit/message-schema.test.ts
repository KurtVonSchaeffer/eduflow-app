import { expect, it } from "vitest";
import { MESSAGE_MAX, messageSchema } from "@/features/messages/schemas";

it("trims a message", () => {
  expect(messageSchema.parse({ body: "  Lerato is ill.\nBack Monday. " }).body).toBe("Lerato is ill.\nBack Monday.");
});

it("refuses empty, over-long and non-text messages", () => {
  expect(messageSchema.safeParse({ body: "   " }).success).toBe(false);
  expect(messageSchema.safeParse({ body: "x".repeat(MESSAGE_MAX + 1) }).success).toBe(false);
  expect(messageSchema.safeParse({ body: { $ne: "" } }).success).toBe(false);
});
