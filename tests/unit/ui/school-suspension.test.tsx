import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ViewOnlyNotice } from "@/features/schools/components/ViewOnlyNotice";
import { VIEW_ONLY } from "@/features/schools/suspension";
import { translatorIn } from "@/lib/i18n";
import { LanguageProvider } from "@/lib/i18n/client";

let path = "/teacher/dashboard";
vi.mock("next/navigation", () => ({ usePathname: () => path }));
const setReadOnlyFrom = vi.fn();
vi.mock("@/features/schools/actions", () => ({ setReadOnlyFrom }));
const { SuspensionForm } = await import("@/features/schools/components/SuspensionForm");

const TODAY = "2026-12-30";
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date(`${TODAY}T08:00:00Z`), toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

test("suggests two weeks' warning and suspends from the chosen day", async () => {
  setReadOnlyFrom.mockResolvedValue({ ok: true, data: null });
  render(<SuspensionForm schoolId="s" readOnlyFrom={null} today={TODAY} />);
  expect(screen.getByLabelText("View-only from")).toHaveValue("2027-01-13");
  fireEvent.change(screen.getByLabelText("View-only from"), { target: { value: "2027-01-20" } });
  await act(async () => fireEvent.submit(screen.getByTestId("suspension-form")));
  expect(setReadOnlyFrom).toHaveBeenCalledWith("s", "2027-01-20");
});

test("restores a suspended school, and shows why it could not", async () => {
  setReadOnlyFrom.mockResolvedValue({ ok: false, error: "Something went wrong." });
  render(<SuspensionForm schoolId="s" readOnlyFrom={TODAY} today={TODAY} />);
  expect(screen.getByRole("heading", { name: "This school is suspended" })).toBeInTheDocument();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Restore school" })));
  expect(setReadOnlyFrom).toHaveBeenCalledWith("s", null);
  expect(screen.getByText("Something went wrong.")).toBeInTheDocument();
});

test("a refused date's message goes once the date is changed", async () => {
  setReadOnlyFrom.mockResolvedValue({ ok: false, error: "Choose today or a later date." });
  render(<SuspensionForm schoolId="s" readOnlyFrom={null} today={TODAY} />);
  await act(async () => fireEvent.submit(screen.getByTestId("suspension-form")));
  expect(screen.getByText("Choose today or a later date.")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("View-only from"), { target: { value: "2027-01-20" } });
  expect(screen.queryByText("Choose today or a later date.")).toBeNull();
});

test("the warning becomes the notice on the next page once the day has come", () => {
  const { rerender } = render(<ViewOnlyNotice readOnlyFrom="2026-12-31" audience="staff" />);
  expect(screen.getByRole("status")).toHaveTextContent("becomes view-only");
  vi.setSystemTime(new Date("2026-12-31T08:00:00Z"));
  path = "/teacher/classes";
  rerender(<ViewOnlyNotice readOnlyFrom="2026-12-31" audience="staff" />);
  expect(screen.getByRole("status")).toHaveTextContent("Your school is view-only.");
});

test("warns staff beforehand, but not parents", () => {
  const { rerender } = render(<ViewOnlyNotice readOnlyFrom="2027-01-13" audience="staff" />);
  expect(screen.getByRole("status")).toHaveTextContent("becomes view-only on 13 Jan 2027");
  rerender(<ViewOnlyNotice readOnlyFrom="2027-01-13" audience="parent" />);
  expect(screen.queryByRole("status")).toBeNull();
});

test("tells everyone once it is view-only, and nobody at an active school", () => {
  const { rerender } = render(<ViewOnlyNotice readOnlyFrom={TODAY} audience="staff" />);
  expect(screen.getByRole("status")).toHaveTextContent("Your school is view-only.");
  rerender(<ViewOnlyNotice readOnlyFrom={TODAY} audience="parent" />);
  expect(screen.getByRole("status")).toHaveTextContent("update emergency contacts");
  rerender(<ViewOnlyNotice readOnlyFrom={null} audience="staff" />);
  expect(screen.queryByRole("status")).toBeNull();
});

test("tells a parent in Afrikaans when they chose it", () => {
  render(<LanguageProvider language="af"><ViewOnlyNotice readOnlyFrom={TODAY} audience="parent" /></LanguageProvider>);
  expect(screen.getByRole("status")).toHaveTextContent("EduFlow is tans net vir lees by u skool.");
  expect(translatorIn("af").message(VIEW_ONLY)).toContain("net vir lees");
});
