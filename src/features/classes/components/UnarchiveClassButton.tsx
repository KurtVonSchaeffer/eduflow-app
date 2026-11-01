"use client";

import { ArchiveRestore } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { unarchiveClass } from "@/features/classes/actions";

export function UnarchiveClassButton({ classId, name }: { classId: string; name: string }) {
  return (
    <ConfirmDialog
      trigger={
        <Button variant="soft">
          <ArchiveRestore aria-hidden className="size-4" />
          Restore class
        </Button>
      }
      title={`Restore ${name}?`}
      description="The class shows in class lists and pickers again, and you can edit it and add learners."
      confirmLabel="Yes, restore"
      onConfirm={async () => {
        const result = await unarchiveClass(classId);
        toast(result.ok ? { title: "Class restored." } : { title: result.error, tone: "danger" });
      }}
    />
  );
}
