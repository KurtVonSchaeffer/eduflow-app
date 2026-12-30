import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { FeeStatement } from "@/features/fees/components/FeeStatement";
import { translatorIn } from "@/lib/i18n";

const language = vi.fn(() => "en");
vi.mock("@/lib/i18n/server", () => ({ getT: async () => translatorIn(language()) }));

const NOTE = "This includes fees that are not due yet.";
const entry = (id: string, amountCents: number, dueDate: string | null = null) => ({ id, description: id, amountCents, date: "2026-01-10", dueDate });

it("says so when part of what is owing is not due yet", async () => {
  render(await FeeStatement({ entries: [entry("old", 10_000), entry("later", 5_000, "2999-01-31"), entry("paid", -4_000)] }));
  expect(screen.getByText(NOTE)).toBeTruthy();
});

it("does not when payments already cover the fees still to come", async () => {
  render(await FeeStatement({ entries: [entry("old", 10_000), entry("later", 5_000, "2999-01-31"), entry("paid", -5_000)] }));
  expect(screen.getByTestId("fee-balance").textContent).toContain("100.00 owing");
  expect(screen.queryByText(NOTE)).toBeNull();
});

it("shows the due date and the note in Afrikaans to a parent who chose that", async () => {
  language.mockReturnValueOnce("af");
  render(await FeeStatement({ entries: [entry("later", 5_000, "2999-01-31")] }));
  expect(screen.getByText("Dit sluit skoolgeld in wat nog nie betaalbaar is nie.")).toBeTruthy();
  expect(screen.getByRole("listitem").textContent).toContain(" · Betaalbaar teen Do, 31 Jan 2999");
});
