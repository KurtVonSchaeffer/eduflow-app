import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { PortalError, SiteError } from "@/components/shell/portal-states";

it.each([
  ["site", (retry: () => void) => <SiteError retry={retry} />, "Go to the home page", "/"],
  ["portal", (retry: () => void) => <PortalError home="/parent/dashboard" retry={retry} />, "Back to dashboard", "/parent/dashboard"],
])("the %s error page can load the page again or go back", async (_name, page, link, href) => {
  const retry = vi.fn();
  render(page(retry));
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
  expect(screen.getByRole("link", { name: link }).getAttribute("href")).toBe(href);
});
