"use client";

import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { removeFundraiser } from "@/features/fundraisers/actions";

export function RemoveFundraiserButton({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmDialog
      trigger={<IconButton label={`Remove "${name}"`} icon={Trash2} variant="ghost" />}
      title="Remove this fundraiser and all its amounts?"
      description="Every amount teachers recorded for it is removed too. This can't be undone."
      confirmLabel="Remove"
      tone="danger"
      onConfirm={async () => {
        const result = await removeFundraiser(id); // goes back to the list when it works
        if (result && !result.ok) toast({ title: result.error, tone: "danger" });
      }}
    />
  );
}
