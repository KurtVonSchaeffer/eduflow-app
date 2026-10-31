import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { GradientCard } from "@/components/ui/gradient-card";
import { StatCard } from "@/components/ui/stat-card";

test("Chip truncates long text and keeps full text in title", () => {
  const long = "A".repeat(150);
  render(<Chip>{long}</Chip>);
  const el = screen.getByText(long);
  expect(el).toHaveClass("truncate");
  expect(el.closest("[title]")).toHaveAttribute("title", long);
});

test("GradientCard title uses ink and clamps to 2 lines", () => {
  render(<GradientCard tone="peach" title="Thandi Mokoena" />);
  expect(screen.getByRole("heading", { name: "Thandi Mokoena" })).toHaveClass("text-ink", "line-clamp-2");
});

test("GradientCard long title keeps the full text in title", () => {
  const long = "B".repeat(150);
  render(<GradientCard tone="sky" title={long} />);
  expect(screen.getByRole("heading", { name: long })).toHaveAttribute("title", long);
});

test("Avatar initials", () => {
  render(<Avatar name="thandi van der merwe" />);
  expect(screen.getByText("TV")).toBeInTheDocument();
});

test("AvatarStack shows overflow count", () => {
  render(<AvatarStack names={["A B", "C D", "E F", "G H"]} max={2} />);
  expect(screen.getByText("+2")).toBeInTheDocument();
});

test("EmptyState shows title and action", () => {
  render(<EmptyState illustration="folder" title="No learners yet" action={<a href="/admin/students/new">Add a learner</a>} />);
  expect(screen.getByRole("heading", { name: "No learners yet" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Add a learner" })).toBeInTheDocument();
});

test("StatCard with href is a link named by label and value", () => {
  render(<StatCard tone="rose" label="Awaiting review" value={5} href="/admin/incidents" />);
  expect(screen.getByRole("link", { name: /awaiting review.*5|5.*awaiting review/i })).toBeInTheDocument();
});

test("Card renders a titled section", () => {
  render(<Card title="Your classes">x</Card>);
  expect(screen.getByRole("heading", { level: 2, name: "Your classes" })).toBeInTheDocument();
});
