"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { requestDeletion } from "@/features/privacy/actions";
import type { DeletionRequest } from "@/features/privacy/queries";
import { formatDate } from "@/lib/format";

/** A parent's rights over what is kept about their child: get a copy, or ask for it to be deleted. */
export function ChildInformationCard({ studentId, firstName, request }: { studentId: string; firstName: string; request: DeletionRequest | null }) {
  return (
    <Card title={`${firstName}'s information`}>
      <div className="flex flex-col gap-4" data-testid="child-information">
        <Button asChild variant="soft" className="self-start">
          <Link href={`/parent/children/${studentId}/data`}>
            <Download aria-hidden className="size-4" />
            Get a copy
          </Link>
        </Button>
        {request?.status === "refused" && (
          <div className="rounded-field bg-surface-muted px-4 py-3 text-sm text-ink">
            <p className="font-semibold">The school decided not to delete {firstName}&apos;s records.</p>
            <p className="mt-1 [overflow-wrap:anywhere] whitespace-pre-wrap">{request.reason}</p>
          </div>
        )}
        {request?.status === "pending" ? (
          <p className="text-sm text-ink">
            The school was asked on {formatDate(request.createdAt)} to delete {firstName}&apos;s records, and still has to decide.
          </p>
        ) : (
          <ConfirmDialog
            trigger={<Button variant="soft" className="self-start">Ask the school to delete this</Button>}
            title={`Ask to delete ${firstName}'s records?`}
            description={`The school decides, and must tell you why if it says no. If it agrees, everything about ${firstName} is deleted for good and disappears from your account. Get a copy first if you want to keep it.`}
            confirmLabel="Ask the school"
            tone="danger"
            onConfirm={async () => {
              const result = await requestDeletion(studentId);
              toast(result.ok ? { title: "The school has been asked." } : { title: result.error, tone: "danger" });
            }}
          />
        )}
      </div>
    </Card>
  );
}
