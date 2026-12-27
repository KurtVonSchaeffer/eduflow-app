"use client";

import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { removeEvent } from "@/features/calendar/actions";

export function RemoveEventButton({ id, title }: { id: string; title: string }) {
  return (
    <ConfirmDialog
      trigger={<IconButton label={`Remove "${title}"`} icon={Trash2} variant="ghost" />}
      title="Remove this event?"
      description="Teachers and parents will no longer see it. This can't be undone."
      confirmLabel="Remove"
      tone="danger"
      onConfirm={async () => {
        const result = await removeEvent(id);
        toast(result.ok ? { title: "Event removed." } : { title: result.error, tone: "danger" });
      }}
    />
  );
}
