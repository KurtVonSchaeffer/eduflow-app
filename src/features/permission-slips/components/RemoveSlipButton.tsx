"use client";

import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { removeSlip } from "@/features/permission-slips/actions";

export function RemoveSlipButton({ id, title }: { id: string; title: string }) {
  return (
    <ConfirmDialog
      trigger={<IconButton label={`Remove "${title}"`} icon={Trash2} variant="ghost" />}
      title="Remove this slip and its answers?"
      description="Parents will no longer see it, and nobody is told. Print the answers first if you need them. This can't be undone."
      confirmLabel="Remove"
      tone="danger"
      onConfirm={async () => {
        const result = await removeSlip(id); // goes back to the list when it works
        if (result && !result.ok) toast({ title: result.error, tone: "danger" });
      }}
    />
  );
}
