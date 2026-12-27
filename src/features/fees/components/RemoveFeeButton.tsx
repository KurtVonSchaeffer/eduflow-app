"use client";

import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { removeFee } from "@/features/fees/actions";

export function RemoveFeeButton({ kind, id, name }: { kind: "entry" | "batch"; id: string; name: string }) {
  return (
    <ConfirmDialog
      trigger={<IconButton label={`Remove "${name}"`} icon={Trash2} variant="ghost" />}
      title={kind === "batch" ? "Remove this charge from every learner?" : "Remove this from the account?"}
      description="Balances change straight away. The removal is recorded in the audit log."
      confirmLabel="Remove"
      tone="danger"
      onConfirm={async () => {
        const result = await removeFee(kind, id);
        toast(result.ok ? { title: "Removed." } : { title: result.error, tone: "danger" });
      }}
    />
  );
}
