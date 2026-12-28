import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

const addFundraiser = vi.fn();
const saveAmounts = vi.fn();
vi.mock("@/features/fundraisers/actions", () => ({ addFundraiser, saveAmounts }));
const { AmountSheet } = await import("@/features/fundraisers/components/AmountSheet");
const { FundraiserForm } = await import("@/features/fundraisers/components/FundraiserForm");

const sheet = (lerato: number | null, sipho: number | null, thandi: number | null) => (
  <AmountSheet
    fundraiserId="f"
    classId="c"
    readOnly={false}
    learners={[{ id: "l", name: "Lerato", amountCents: lerato }, { id: "s", name: "Sipho", amountCents: sipho }, { id: "t", name: "Thandi", amountCents: thandi }]}
  />
);
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () => act(async () => fireEvent.submit(screen.getByTestId("amount-sheet")));
const sent = (call: number) => Object.fromEntries(saveAmounts.mock.calls[call][3]);

beforeEach(() => vi.clearAllMocks());

test("sends only the amounts that were changed, with a cleared one as blank", async () => {
  saveAmounts.mockResolvedValue({ ok: true, data: null });
  render(sheet(null, null, 5000));
  type("Sipho", "20");
  type("Thandi", "");
  await save();
  expect(sent(0)).toEqual({ "amount-s": "20", "amount-t": "" });
});

test("after saving, another teacher's newer amount is shown and not sent back", async () => {
  saveAmounts.mockResolvedValue({ ok: true, data: null });
  const { rerender } = render(sheet(null, null, null));
  type("Lerato", "50");
  await save();
  rerender(sheet(6000, null, null));
  expect(screen.getByLabelText("Lerato")).toHaveValue("60");
  type("Sipho", "20");
  await save();
  expect(sent(1)).toEqual({ "amount-s": "20" });
});

test("a 0 saved as nothing is not sent again with the next save", async () => {
  saveAmounts.mockResolvedValue({ ok: true, data: null });
  render(sheet(null, null, null));
  type("Lerato", "0");
  await save();
  type("Sipho", "20");
  await save();
  expect(sent(1)).toEqual({ "amount-s": "20" });
});

test("a refused amount stays as typed and is sent again", async () => {
  saveAmounts.mockResolvedValue({ ok: false, error: "no" });
  render(sheet(null, null, null));
  type("Lerato", "5o");
  await save();
  expect(screen.getByLabelText("Lerato")).toHaveValue("5o");
  await save();
  expect(sent(1)).toEqual({ "amount-l": "5o" });
});

test("the fundraiser form is locked while it saves, and keeps what was typed when refused", async () => {
  let finish: (result: unknown) => void = () => {};
  addFundraiser.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  render(<FundraiserForm today="2027-03-01" />);
  type("How to pay", "Cash");
  await act(async () => fireEvent.submit(screen.getByTestId("fundraiser-form")));
  expect(screen.getByLabelText("How to pay")).toBeDisabled();
  await act(async () => finish({ ok: false, error: "no" }));
  expect(screen.getByLabelText("How to pay")).toBeEnabled();
  expect(screen.getByLabelText("How to pay")).toHaveValue("Cash");
});
