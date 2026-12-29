import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { FeesDue } from "@/features/fees/components/FeesDue";

it("tells a parent what is overdue and what is due next, for each child", () => {
  render(
    <FeesDue
      due={[
        { studentId: "s1", firstName: "Lerato", overdueCents: 120000, next: { date: "2027-01-29", cents: 50000 } },
        { studentId: "s2", firstName: "Sipho", overdueCents: 0, next: { date: "2027-01-29", cents: 50000 } },
      ]}
    />,
  );
  const [lerato, sipho] = screen.getAllByRole("listitem").map((li) => li.textContent?.replace(/\u00a0/g, " "));
  expect(lerato).toContain("R 1 200.00 is overdue for Lerato.");
  expect(lerato).toContain("R 500.00 is due for Lerato by Fri, 29 Jan 2027.");
  expect(sipho).not.toContain("overdue");
  expect(screen.getByRole("link", { name: "See how to pay for Lerato" }).getAttribute("href")).toBe("/parent/children/s1#fees");
});

it("shows nothing when nothing is due", () => {
  expect(render(<FeesDue due={[]} />).container.innerHTML).toBe("");
});
