import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { FeeStatement } from "@/features/fees/components/FeeStatement";

const NOTE = "This includes fees that are not due yet.";
const entry = (id: string, amountCents: number, dueDate: string | null = null) => ({ id, description: id, amountCents, date: "2026-01-10", dueDate });

it("says so when part of what is owing is not due yet", () => {
  render(<FeeStatement entries={[entry("old", 10_000), entry("later", 5_000, "2999-01-31"), entry("paid", -4_000)]} />);
  expect(screen.getByText(NOTE)).toBeTruthy();
});

it("does not when payments already cover the fees still to come", () => {
  render(<FeeStatement entries={[entry("old", 10_000), entry("later", 5_000, "2999-01-31"), entry("paid", -5_000)]} />);
  expect(screen.getByTestId("fee-balance").textContent).toContain("100.00 owing");
  expect(screen.queryByText(NOTE)).toBeNull();
});
