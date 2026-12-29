"use client";

import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { remindFees } from "@/features/fees/actions";
import { plural } from "@/lib/format";

export function RemindFeesButton() {
  return (
    <ConfirmDialog
      trigger={
        <Button variant="soft" className="shrink-0 self-start">
          <Mail aria-hidden className="size-4" />
          Remind parents
        </Button>
      }
      title="Remind parents with overdue fees?"
      description="They each get one email, which doesn't say how much is owed. Families with a payment arrangement are left out. Record the latest payments first. A parent gets at most one a week, so if some emails fail you can send again and only they get it."
      confirmLabel="Send reminder"
      onConfirm={async () => {
        const result = await remindFees();
        toast(result.ok ? { title: `Reminding ${plural(result.data, "parent")}.` } : { title: result.error, tone: "danger" });
      }}
    />
  );
}
