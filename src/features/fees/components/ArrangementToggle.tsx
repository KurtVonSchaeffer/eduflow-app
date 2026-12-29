"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { setFeeArrangement } from "@/features/fees/actions";

/** Leaves a family that agreed something with the school out of fee reminders, or puts them back. */
export function ArrangementToggle({ studentId, active }: { studentId: string; active: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-ink-muted" data-testid="fee-arrangement">
        {active ? "This family has a payment arrangement, so they get no fee reminders." : "Has this family agreed a payment arrangement? They can be left out of fee reminders."}
      </p>
      <Button
        variant="soft"
        loading={pending}
        className="shrink-0 self-start"
        onClick={() =>
          startTransition(async () => {
            const result = await setFeeArrangement(studentId, !active);
            if (!result.ok) toast({ title: result.error, tone: "danger" });
          })
        }
      >
        {active ? "End arrangement" : "Note an arrangement"}
      </Button>
    </div>
  );
}
