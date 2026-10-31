import { render, screen } from "@testing-library/react";
import { Menu } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { expect, test } from "vitest";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";

test("loading disables and marks busy, keeps accessible name", () => {
  render(<Button loading>Save</Button>);
  const b = screen.getByRole("button", { name: /save/i });
  expect(b).toBeDisabled();
  expect(b).toHaveAttribute("aria-busy", "true");
});

test("asChild renders a link with button styles", () => {
  render(
    <Button asChild>
      <a href="/demo">Request a demo</a>
    </Button>,
  );
  expect(screen.getByRole("link", { name: "Request a demo" })).toHaveClass("rounded-full");
});

test("IconButton exposes its label", () => {
  render(<IconButton label="Open menu" icon={Menu} />, { wrapper: TooltipProvider });
  expect(screen.getByRole("button", { name: "Open menu" })).toBeInTheDocument();
});

test("size md is at least 44px tall", () => {
  render(<Button>Go</Button>);
  expect(screen.getByRole("button").className).toMatch(/\bh-11\b|\bmin-h-11\b/);
});

test("IconButton is at least 44px", () => {
  render(<IconButton label="Close" icon={Menu} />, { wrapper: TooltipProvider });
  expect(screen.getByRole("button").className).toMatch(/\bsize-11\b|\bsize-12\b/);
});

test("IconButton with href renders a labelled link", () => {
  render(<IconButton label="Back" icon={Menu} href="/teacher/dashboard" />, { wrapper: TooltipProvider });
  expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/teacher/dashboard");
});
