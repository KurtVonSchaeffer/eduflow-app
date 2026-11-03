"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { deleteAnnouncement } from "@/features/announcements/actions";

export function DeleteAnnouncementButton({ id, title }: { id: string; title: string }) {
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" className="text-danger" aria-label={`Delete "${title}"`}>
          <Trash2 aria-hidden className="size-4" />
          Delete
        </Button>
      }
      title="Delete this announcement?"
      description="Teachers and parents will no longer see it. This cannot be undone."
      confirmLabel="Yes, delete"
      tone="danger"
      onConfirm={async () => {
        const result = await deleteAnnouncement(id);
        toast(result.ok ? { title: "Announcement deleted." } : { title: result.error, tone: "danger" });
      }}
    />
  );
}
