"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { releaseReports, takeBackReports } from "@/features/marks/actions";
import type { Term } from "@/features/marks/logic";

export function ReleaseReports({ classId, term, released }: { classId: string; term: Term; released: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmDialog
        trigger={<Button type="button">{released ? "Release again" : "Release to parents"}</Button>}
        title={released ? "Release these reports again?" : "Release these reports?"}
        description="Each parent sees their own child's report as it is now, and is told about it if their alerts are on. Later changes to marks only show once you release again."
        confirmLabel="Release"
        onConfirm={async () => {
          const result = await releaseReports(classId, term);
          toast(result.ok ? { title: "Reports released." } : { title: result.error, tone: "danger" });
        }}
      />
      {released && (
        <ConfirmDialog
          trigger={<Button type="button" variant="soft">Take back</Button>}
          title="Take these reports back?"
          description="Parents will no longer see them. The marks and comments stay."
          confirmLabel="Take back"
          tone="danger"
          onConfirm={async () => {
            const result = await takeBackReports(classId, term);
            toast(result.ok ? { title: "Reports taken back." } : { title: result.error, tone: "danger" });
          }}
        />
      )}
    </div>
  );
}
