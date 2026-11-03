import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Toaster, toast } from "@/components/ui/toast";

test("Dialog restores focus on Escape", async () => {
  const user = userEvent.setup();
  render(
    <Dialog trigger={<button>Open</button>} title="Remove teacher">
      <p>Body</p>
    </Dialog>,
  );
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(screen.getByRole("dialog", { name: "Remove teacher" })).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
});

test("ConfirmDialog calls onConfirm once and closes", async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(<ConfirmDialog trigger={<button>Withdraw</button>} title="Withdraw learner?" description="Their link code is revoked." confirmLabel="Yes, withdraw" tone="danger" onConfirm={onConfirm} />);
  await user.click(screen.getByRole("button", { name: "Withdraw" }));
  await user.click(screen.getByRole("button", { name: "Yes, withdraw" }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("ConfirmDialog cancel does not confirm", async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(<ConfirmDialog trigger={<button>Revoke</button>} title="Revoke?" description="x" confirmLabel="Revoke code" onConfirm={onConfirm} />);
  await user.click(screen.getByRole("button", { name: "Revoke" }));
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onConfirm).not.toHaveBeenCalled();
});

test("toast shows a status message", async () => {
  render(<Toaster />);
  act(() => toast({ title: "Teachers saved." }));
  expect(await screen.findByText("Teachers saved.")).toBeInTheDocument();
});
