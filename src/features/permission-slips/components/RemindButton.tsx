"use client";

import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { remindSlip } from "@/features/permission-slips/actions";
import { plural } from "@/lib/format";

export function RemindButton({ id }: { id: string }) {
  return (
    <ConfirmDialog
      trigger={
        <Button variant="soft">
          <Mail aria-hidden className="size-4" />
          Remind parents
        </Button>
      }
      title="Remind parents who have not answered?"
      description="They each get one email. You can do this once a day."
      confirmLabel="Send reminder"
      onConfirm={async () => {
        const result = await remindSlip(id);
        toast(result.ok ? { title: `Reminding ${plural(result.data, "parent")}.` } : { title: result.error, tone: "danger" });
      }}
    />
  );
}
