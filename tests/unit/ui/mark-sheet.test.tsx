import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

const saveMarks = vi.fn().mockResolvedValue({ ok: true, data: null });
vi.mock("@/features/marks/actions", () => ({ saveMarks }));
const { MarkSheet } = await import("@/features/marks/components/MarkSheet");

const learners = [
  { id: "a", firstName: "Amahle", lastName: "Dlamini", admissionNumber: "1", mark: 20 },
  { id: "s", firstName: "Sipho", lastName: "Mokoena", admissionNumber: "2", mark: null },
];
const sheet = { assessmentId: "x", title: "Test 1", outOf: 50, shared: false, learners };

function paste(text: string) {
  fireEvent.click(screen.getByRole("button", { name: "Paste from a spreadsheet" }));
  fireEvent.change(screen.getByLabelText("Learners and marks"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Fill in marks" }));
}

test("pasting fills in the sheet, keeps other marks, and saves only when the teacher presses Save", async () => {
  render(<MarkSheet {...sheet} readOnly={false} />);
  paste("Sipho Mokoena\t42\nBen Fourie\t10");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("1 mark filled in");
  expect(screen.getByRole("status")).toHaveTextContent("Ben Fourie is not in this class.");
  expect(screen.getByLabelText("Mokoena, Sipho")).toHaveValue("42");
  expect(screen.getByLabelText("Dlamini, Amahle")).toHaveValue("20");
  expect(saveMarks).not.toHaveBeenCalled();

  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save marks" })));
  const form = saveMarks.mock.calls[0][2] as FormData;
  expect([form.get("mark-a"), form.get("mark-s")]).toEqual(["20", "42"]);
});

test("a list that cannot be used stays open with the reason", () => {
  render(<MarkSheet {...sheet} readOnly={false} />);
  paste("Ben Fourie\t10");
  expect(screen.getByRole("alert")).toHaveTextContent("Ben Fourie is not in this class.");
  expect(screen.getByLabelText("Learners and marks")).toHaveValue("Ben Fourie\t10");
});

test("an archived class cannot be filled in", () => {
  render(<MarkSheet {...sheet} readOnly />);
  expect(screen.queryByRole("button", { name: "Paste from a spreadsheet" })).toBeNull();
});
