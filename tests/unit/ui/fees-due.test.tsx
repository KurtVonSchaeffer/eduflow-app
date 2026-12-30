import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { FeesDue } from "@/features/fees/components/FeesDue";
import { translatorIn } from "@/lib/i18n";

const language = vi.fn(() => "en");
vi.mock("@/lib/i18n/server", () => ({ getT: async () => translatorIn(language()) }));

const due = [
  { studentId: "s1", firstName: "Lerato", overdueCents: 120000, next: { date: "2027-01-29", cents: 50000 } },
  { studentId: "s2", firstName: "Sipho", overdueCents: 0, next: { date: "2027-01-29", cents: 50000 } },
];

it("tells a parent what is overdue and what is due next, for each child", async () => {
  render(await FeesDue({ due }));
  const [lerato, sipho] = screen.getAllByRole("listitem").map((li) => li.textContent?.replace(/\u00a0/g, " "));
  expect(lerato).toContain("R 1 200.00 is overdue for Lerato.");
  expect(lerato).toContain("R 500.00 is due for Lerato by Fri, 29 Jan 2027.");
  expect(sipho).not.toContain("overdue");
  expect(screen.getByRole("link", { name: "See how to pay for Lerato" }).getAttribute("href")).toBe("/parent/children/s1#fees");
});

it("says it in Afrikaans to a parent who chose that", async () => {
  language.mockReturnValueOnce("af");
  render(await FeesDue({ due }));
  const card = document.body.textContent?.replace(/\u00a0/g, " ");
  expect(card).toContain("R 1 200.00 is agterstallig vir Lerato.");
  expect(card).toContain("R 500.00 is teen Vr, 29 Jan 2027 betaalbaar vir Lerato.");
  expect(card).not.toMatch(/overdue|due for|how to pay|Already/);
});

it("shows nothing when nothing is due", async () => {
  expect(render(await FeesDue({ due: [] })).container.innerHTML).toBe("");
});
