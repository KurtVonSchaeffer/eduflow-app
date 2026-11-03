import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

const pathname = { current: "/" };
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

import { TooltipProvider } from "@/components/ui/tooltip";
import { BottomNav } from "@/components/ui/bottom-nav";
import { DataTable } from "@/components/ui/data-table";
import { isActive } from "@/components/ui/nav-types";
import { PageHeader } from "@/components/ui/page-header";
import { SideNav } from "@/components/ui/side-nav";

const items = [
  { label: "Home", href: "/teacher/dashboard", icon: "home" as const },
  { label: "Classes", href: "/teacher/classes", icon: "classes" as const },
];

beforeEach(() => {
  pathname.current = "/";
});

test("isActive matches the route and its children only", () => {
  expect(isActive("/teacher/classes", "/teacher/classes")).toBe(true);
  expect(isActive("/teacher/classes/abc", "/teacher/classes")).toBe(true);
  expect(isActive("/teacher/classes-old", "/teacher/classes")).toBe(false);
});

test("BottomNav marks the current tab", () => {
  pathname.current = "/teacher/classes/1";
  render(<BottomNav items={items} />);
  expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Classes" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
});

test("SideNav drawer closes on Escape and restores focus", async () => {
  const user = userEvent.setup();
  pathname.current = "/teacher/dashboard";
  render(<SideNav items={items} header={<span>EduFlow</span>} />);
  await user.click(screen.getByRole("button", { name: "Open menu" }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Open menu" })).toHaveFocus();
});

test("PageHeader renders an h1 and a back link", () => {
  render(<PageHeader title="Learners" backHref="/admin/dashboard" />, { wrapper: TooltipProvider });
  expect(screen.getByRole("heading", { level: 1, name: "Learners" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/admin/dashboard");
});

test("DataTable shows empty slot", () => {
  render(<DataTable caption="Learners" columns={[]} rows={[]} rowKey={() => ""} empty={<p>No learners yet</p>} />);
  expect(screen.getByText("No learners yet")).toBeInTheDocument();
});

test("DataTable renders rows in a captioned table", () => {
  const rows = [{ id: "1", name: "Thandi" }];
  render(<DataTable caption="Learners" columns={[{ key: "name", header: "Name", cell: (r) => r.name }]} rows={rows} rowKey={(r) => r.id} empty={null} />);
  expect(screen.getByRole("table", { name: "Learners" })).toBeInTheDocument();
  expect(screen.getAllByText("Thandi").length).toBeGreaterThan(0);
});

test("SideNav badge is part of the link name as '(n)'", () => {
  pathname.current = "/super-admin/dashboard";
  render(<SideNav items={[{ label: "Demo requests", href: "/super-admin/demo-requests", icon: "inbox", badge: 1 }]} header={<span>EduFlow</span>} />);
  expect(screen.getByRole("link", { name: "Demo requests (1)" })).toBeInTheDocument();
});
