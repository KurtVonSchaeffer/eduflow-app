import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const refresh = vi.fn();
const router = { refresh };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
const sendMessage = vi.fn();
const markThreadRead = vi.fn();
vi.mock("@/features/messages/actions", () => ({ sendMessage, markThreadRead }));
const { MessageForm } = await import("@/features/messages/components/MessageForm");

const thread = { studentId: "s", parentId: "p", lastId: "m2" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

test("marks messages read up to the last one shown, and tries again after a failure", async () => {
  markThreadRead.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ ok: true, data: null });
  render(<MessageForm {...thread} unread={1} canSend />);
  expect(markThreadRead).toHaveBeenCalledWith({ studentId: "s", parentId: "p" }, "m2");
  await act(() => vi.advanceTimersByTimeAsync(15_000));
  expect(markThreadRead).toHaveBeenCalledTimes(2);
  expect(refresh).toHaveBeenCalledTimes(1);
});

test("clears a sent message but keeps anything typed while it was sending", async () => {
  let finish: (result: unknown) => void = () => {};
  sendMessage.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
  render(<MessageForm {...thread} unread={0} canSend />);
  const box = screen.getByLabelText("Message");
  const send = async (whileSending?: string) => {
    fireEvent.change(box, { target: { value: "Hello" } });
    await act(async () => fireEvent.submit(box.closest("form")!));
    if (whileSending) fireEvent.change(box, { target: { value: whileSending } });
    await act(async () => finish({ ok: true, data: null }));
  };
  await send();
  expect(box).toHaveValue("");
  await send("Hello, and one more thing");
  expect(box).toHaveValue("Hello, and one more thing");
});
