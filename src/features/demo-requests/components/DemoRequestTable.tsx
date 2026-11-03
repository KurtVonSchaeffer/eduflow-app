"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { updateDemoRequest } from "@/features/demo-requests/actions";
import type { DemoRequestRow } from "@/features/demo-requests/queries";
import { LEARNER_BAND_LABEL } from "@/features/demo-requests/schemas";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { cardClass, fieldClass } from "@/components/ui/form-styles";

const STATUS_LABEL = { new: "New", contacted: "Contacted", closed: "Closed" } as const;
const STATUS_TONE = { new: "sky", contacted: "lavender", closed: "neutral" } as const;

function DemoRequestItem({ r, when }: { r: DemoRequestRow; when: string }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState(r.internal_note ?? "");
  const [message, setMessage] = useState<string | null>(null);

  function run(patch: Parameters<typeof updateDemoRequest>[1], success: string | null) {
    setMessage(null);
    start(async () => {
      const res = await updateDemoRequest(r.id, patch);
      setMessage(res.ok ? success : res.error);
    });
  }

  return (
    <li data-testid="demo-request" className={`${cardClass} space-y-3`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-headline text-lg font-bold text-ink">{r.school_name}</p>
          <p className="text-sm text-ink-muted">
            {r.full_name} · {r.role} · {LEARNER_BAND_LABEL[r.learner_band]} learners
          </p>
          <p className="text-sm">
            <a href={`mailto:${r.email}`} className="text-ink hover:underline">{r.email}</a>
            {r.phone ? ` · ${r.phone}` : ""}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Chip tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Chip>
          <p className="text-xs text-ink-muted">{when}</p>
        </div>
      </div>
      {r.message && <p className="whitespace-pre-wrap text-sm text-ink">{r.message}</p>}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-ink" htmlFor={`note-${r.id}`}>
          Internal note
        </label>
        <textarea id={`note-${r.id}`} name="internalNote" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={`${fieldClass} h-auto py-3`} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="soft" disabled={pending} onClick={() => run({ internalNote: note }, "Note saved.")}>Save note</Button>
        {r.status === "new" && (
          <Button size="sm" variant="soft" disabled={pending} onClick={() => run({ status: "contacted" }, null)}>Mark contacted</Button>
        )}
        {r.status !== "closed" && (
          <Button size="sm" variant="soft" disabled={pending} onClick={() => run({ status: "closed" }, null)}>Close</Button>
        )}
        {r.status === "closed" && (
          <Button size="sm" variant="soft" disabled={pending} onClick={() => run({ status: "new" }, null)}>Reopen</Button>
        )}
        <Button asChild size="sm"><Link href={`/super-admin/dashboard?name=${encodeURIComponent(r.school_name)}`}>Create school</Link></Button>
        {message && <span role="status" className="text-xs font-semibold text-ink">{message}</span>}
      </div>
    </li>
  );
}

export function DemoRequestTable({ requests, whenById }: { requests: DemoRequestRow[]; whenById: Record<string, string> }) {
  if (requests.length === 0) return <EmptyState illustration="megaphone" title="No demo requests yet." body="Requests from the product site appear here." />;
  return (
    <ul className="flex flex-col gap-4">
      {requests.map((r) => <DemoRequestItem key={r.id} r={r} when={whenById[r.id]} />)}
    </ul>
  );
}
