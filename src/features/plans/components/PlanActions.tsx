"use client";

import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { removePlan, setPlanShared } from "@/features/plans/actions";

/** Sharing (its owner only) and removing one plan. */
export function PlanActions({ id, title, shared, mine }: { id: string; title: string; shared: boolean; mine: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <>
      {mine && (
        <Button
          type="button"
          variant="soft"
          size="sm"
          loading={pending}
          aria-label={shared ? `Stop sharing ${title}` : `Share ${title}`}
          onClick={() =>
            startTransition(async () => {
              const result = await setPlanShared(id, !shared);
              toast(result.ok ? { title: shared ? "Only you can see it now." : "Shared with your school's teachers." } : { title: result.error, tone: "danger" });
            })
          }
        >
          {shared ? "Stop sharing" : "Share"}
        </Button>
      )}
      <ConfirmDialog
        trigger={<IconButton label={`Remove ${title}`} icon={Trash2} variant="ghost" />}
        title="Remove this learning plan?"
        description={shared ? "It goes for everyone it was shared with, and cannot be brought back." : "It cannot be brought back."}
        confirmLabel="Remove"
        tone="danger"
        onConfirm={async () => {
          const result = await removePlan(id);
          toast(result.ok ? { title: "Learning plan removed." } : { title: result.error, tone: "danger" });
        }}
      />
    </>
  );
}
