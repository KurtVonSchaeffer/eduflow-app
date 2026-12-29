"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, FormError, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { approveDeletion, refuseDeletion } from "@/features/privacy/actions";
import { REASON_MAX } from "@/features/privacy/policy";

/** The office's answer to one parent's request. Once deleting has started it can only be finished. */
export function DeletionDecision({ requestId, learnerName, started }: { requestId: string; learnerName: string; started: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {!started && <Refuse requestId={requestId} learnerName={learnerName} />}
      <ConfirmDialog
        trigger={<Button variant="danger">Delete records</Button>}
        title={`Delete everything about ${learnerName}?`}
        description="This cannot be undone. Reports, detentions, marks, messages, photos, attendance, contacts and fees all go, and school totals change. First check what the law says the school must keep, and speak to the other linked parents."
        confirmLabel="Delete for good"
        tone="danger"
        onConfirm={async () => {
          const result = await approveDeletion(requestId);
          toast(result.ok ? { title: "The records were deleted." } : { title: result.error, tone: "danger" });
        }}
      />
    </div>
  );
}

function Refuse({ requestId, learnerName }: { requestId: string; learnerName: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setError(undefined);
        setOpen(next);
      }}
      trigger={<Button variant="soft">Keep records</Button>}
      title={`Keep ${learnerName}'s records?`}
      description="The parents see your reason."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const reason = String(new FormData(event.currentTarget).get("reason") ?? "");
          start(async () => {
            const result = await refuseDeletion(requestId, reason);
            if (!result.ok) return setError(result.error);
            setOpen(false);
            toast({ title: "The parents can now see your answer." });
          });
        }}
      >
        <Field label="Reason">
          <Textarea name="reason" required rows={3} maxLength={REASON_MAX} onChange={() => setError(undefined)} />
        </Field>
        <FormError message={error} />
        <Button type="submit" loading={pending} className="self-start">Send answer</Button>
      </form>
    </Dialog>
  );
}
