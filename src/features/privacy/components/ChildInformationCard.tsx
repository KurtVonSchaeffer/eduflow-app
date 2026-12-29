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
import { useT } from "@/lib/i18n/client";

/** A parent's rights over what is kept about their child: get a copy, or ask for it to be deleted. */
export function ChildInformationCard({ studentId, firstName, request }: { studentId: string; firstName: string; request: DeletionRequest | null }) {
  const t = useT();
  return (
    <Card title={t("{name}'s information", { name: firstName })}>
      <div className="flex flex-col gap-4" data-testid="child-information">
        <Button asChild variant="soft" className="self-start">
          <Link href={`/parent/children/${studentId}/data`}>
            <Download aria-hidden className="size-4" />
            {t("Get a copy")}
          </Link>
        </Button>
        {request?.status === "refused" && (
          <div className="rounded-field bg-surface-muted px-4 py-3 text-sm text-ink">
            <p className="font-semibold">{t("The school decided not to delete {name}'s records.", { name: firstName })}</p>
            <p className="mt-1 [overflow-wrap:anywhere] whitespace-pre-wrap">{request.reason}</p>
          </div>
        )}
        {request?.status === "pending" ? (
          <p className="text-sm text-ink">
            {t("The school was asked on {date} to delete {name}'s records, and still has to decide.", { date: formatDate(request.createdAt, t.language), name: firstName })}
          </p>
        ) : (
          <ConfirmDialog
            trigger={<Button variant="soft" className="self-start">{t("Ask the school to delete this")}</Button>}
            title={t("Ask to delete {name}'s records?", { name: firstName })}
            description={t("The school decides, and must tell you why if it says no. If it agrees, everything about {name} is deleted for good and disappears from your account. Get a copy first if you want to keep it.", { name: firstName })}
            confirmLabel={t("Ask the school")}
            tone="danger"
            onConfirm={async () => {
              const result = await requestDeletion(studentId);
              toast(result.ok ? { title: t("The school has been asked.") } : { title: t.message(result.error), tone: "danger" });
            }}
          />
        )}
      </div>
    </Card>
  );
}
