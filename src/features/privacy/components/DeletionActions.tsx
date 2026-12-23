"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { actionDeletion, retryAttachmentDeletions } from "@/features/privacy/actions";

export function DeletionActions({ requestId, admissionNumber }: { requestId: string; admissionNumber: string }) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function run() {
    setPending(true);
    const result = await actionDeletion(requestId);
    setPending(false);
    if (!result.ok) setError(result.error);
  }

  if (!confirm) {
    return (
      <Button type="button" variant="danger" data-testid={`action-deletion-${admissionNumber}`} onClick={() => setConfirm(true)}>
        Anonymise learner
      </Button>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <p className="text-sm text-ink">This removes the learner&apos;s name and notes. School totals stay.</p>
      <div className="flex gap-2">
        <Button type="button" variant="soft" onClick={() => setConfirm(false)}>Cancel</Button>
        <Button type="button" variant="danger" loading={pending} data-testid={`confirm-deletion-${admissionNumber}`} onClick={run}>
          Confirm anonymise
        </Button>
      </div>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}

export function RetryFileDeletion({ count }: { count: number }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (count === 0) return null;
  return (
    <div className="rounded-card bg-surface p-5 shadow-card">
      <p className="text-sm text-ink">{count} file{count === 1 ? "" : "s"} still need to be removed from storage.</p>
      <Button
        type="button"
        className="mt-3"
        loading={pending}
        data-testid="retry-file-deletion"
        onClick={async () => {
          setPending(true);
          const result = await retryAttachmentDeletions();
          setPending(false);
          if (!result.ok) setError(result.error);
        }}
      >
        Retry file deletion
      </Button>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}
