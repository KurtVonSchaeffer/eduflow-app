import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

const giveDetention = vi.fn();
const recordDetention = vi.fn();
vi.mock("@/features/discipline/actions", () => ({ giveDetention, recordDetention }));
const { DetentionsCard } = await import("@/features/discipline/components/DetentionsCard");

const base = {
  id: "d1", heldOn: "2026-10-14", reason: "Late again", givenBy: "Naledi Dlamini", createdAt: "2026-10-12T09:00:00Z",
  outcome: null, supervisor: "", note: "", recordedBy: null, recordedAt: null,
};
const props = { studentId: "s", today: "2026-10-15", myName: "Naledi Dlamini" };

beforeEach(() => vi.clearAllMocks());

test("records that a learner did not come, with who supervised", async () => {
  recordDetention.mockResolvedValue({ ok: true, data: null });
  render(<DetentionsCard {...props} detentions={[base]} canGive />);
  fireEvent.click(screen.getByRole("button", { name: "Record" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByLabelText("Supervised by")).toHaveValue("Naledi Dlamini");
  fireEvent.change(dialog.getByLabelText("Did the learner come?"), { target: { value: "missed" } });
  await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Save" })));
  const [id, , form] = recordDetention.mock.calls[0];
  expect(id).toBe("d1");
  expect(Object.fromEntries(form)).toEqual({ outcome: "missed", supervisor: "Naledi Dlamini", note: "" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a detention still to come can only be cancelled", () => {
  render(<DetentionsCard {...props} detentions={[{ ...base, heldOn: "2026-10-20" }]} />);
  expect(screen.getByText("Coming up")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Cancel detention" }));
  expect(within(screen.getByRole("dialog")).queryByLabelText("Did the learner come?")).toBeNull();
});

test("only those who may correct a recorded detention are offered it", () => {
  const recorded = { ...base, outcome: "attended" as const, supervisor: "Mr K" };
  const { rerender } = render(<DetentionsCard {...props} detentions={[recorded]} />);
  expect(screen.queryByRole("button")).toBeNull();
  rerender(<DetentionsCard {...props} detentions={[recorded]} canCorrect />);
  expect(screen.getByRole("button", { name: "Correct" })).toBeInTheDocument();
});

test("keeps what was typed when giving detention is refused", async () => {
  giveDetention.mockResolvedValue({ ok: false, error: "Please check the highlighted fields.", fieldErrors: { heldOn: ["Choose a date."] } });
  render(<DetentionsCard {...props} detentions={[]} canGive />);
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Late again" } });
  await act(async () => fireEvent.submit(screen.getByTestId("detention-form")));
  expect(screen.getByText("Choose a date.")).toBeInTheDocument();
  expect(screen.getByLabelText("Reason")).toHaveValue("Late again");
});
