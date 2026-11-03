import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
const setAttachmentShared = vi.fn();
vi.mock("@/features/attachments/actions", () => ({ setAttachmentShared: (...a: unknown[]) => setAttachmentShared(...a) }));
vi.mock("@/lib/supabase/browser", () => ({ createBrowserSupabase: () => ({}) }));

const { AttachmentManager } = await import("@/features/attachments/components/AttachmentManager");

test("admins get a Share with parents checkbox named after each file", () => {
  render(
    <AttachmentManager
      target={{ kind: "incident", id: "00000000-0000-0000-0000-000000000001" }}
      initial={[
        { id: "a", fileName: "photo.png", mimeType: "image/png", sizeBytes: 100, sharedWithParents: false, uploadedBy: null },
        { id: "b", fileName: "notes.pdf", mimeType: "application/pdf", sizeBytes: 100, sharedWithParents: false, uploadedBy: null },
      ]}
      canUpload={false}
      canShare
      removableBy="all"
    />,
    { wrapper: TooltipProvider },
  );
  expect(screen.getByRole("checkbox", { name: "Share with parents: photo.png" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Share with parents: notes.pdf" })).not.toBeChecked();
});

function renderOne() {
  render(
    <AttachmentManager
      target={{ kind: "incident", id: "00000000-0000-0000-0000-000000000001" }}
      initial={[{ id: "a", fileName: "photo.png", mimeType: "image/png", sizeBytes: 100, sharedWithParents: false, uploadedBy: null }]}
      canUpload={false}
      canShare
      removableBy="all"
    />,
    { wrapper: TooltipProvider },
  );
  return screen.getByRole("checkbox", { name: "Share with parents: photo.png" });
}

test("the share tick shows at once while saving", async () => {
  let finish!: (v: unknown) => void;
  setAttachmentShared.mockReturnValueOnce(new Promise((r) => (finish = r)));
  const box = renderOne();
  await userEvent.click(box);
  expect(box).toBeChecked();
  finish({ ok: true, data: null });
  await waitFor(() => expect(box).toBeEnabled());
  expect(box).toBeChecked();
});

test("the share tick is undone when the save fails", async () => {
  setAttachmentShared.mockResolvedValueOnce({ ok: false, error: "You don't have permission to do that." });
  const box = renderOne();
  await userEvent.click(box);
  await waitFor(() => expect(box).not.toBeChecked());
  expect(screen.getByRole("alert")).toHaveTextContent("permission");
});
