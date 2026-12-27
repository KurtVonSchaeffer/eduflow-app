"use client";

import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { removeAttachment } from "@/features/attachments/actions";

export function RemovePhotoButton({ id, date }: { id: string; date: string }) {
  return (
    <ConfirmDialog
      trigger={<IconButton label={`Remove photo from ${date}`} icon={Trash2} variant="ghost" />}
      title="Remove this photo?"
      description="Parents will no longer see it. This can't be undone."
      confirmLabel="Remove"
      tone="danger"
      onConfirm={async () => {
        const result = await removeAttachment(id);
        toast(result.ok ? { title: "Photo removed." } : { title: result.error, tone: "danger" });
      }}
    />
  );
}
