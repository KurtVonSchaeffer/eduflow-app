import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/features/attachments/actions", () => ({}));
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
