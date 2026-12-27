"use client";

import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { removeAssessment } from "@/features/marks/actions";

export function RemoveAssessmentButton({ classId, id, title }: { classId: string; id: string; title: string }) {
  return (
    <ConfirmDialog
      trigger={<IconButton label={`Remove "${title}"`} icon={Trash2} variant="ghost" />}
      title="Remove this and all its marks?"
      description="This can't be undone. Reports already released stay as they are."
      confirmLabel="Remove"
      tone="danger"
      onConfirm={async () => {
        const result = await removeAssessment(classId, id); // goes back to the list when it works
        if (result && !result.ok) toast({ title: result.error, tone: "danger" });
      }}
    />
  );
}
