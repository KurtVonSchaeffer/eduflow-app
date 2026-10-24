"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { updateDemoRequest } from "@/features/demo-requests/actions";
import type { DemoRequestRow } from "@/features/demo-requests/queries";
import { LEARNER_BAND_LABEL } from "@/features/demo-requests/schemas";
import { cardClass, fieldClass, linkButtonClass } from "@/components/ui/form-styles";

const STATUS_LABEL = { new: "New", contacted: "Contacted", closed: "Closed" } as const;
const STATUS_TONE = {
  new: "bg-amber-100 text-amber-800",
  contacted: "bg-sky-100 text-sky-800",
  closed: "bg-slate-200 text-slate-600",
} as const;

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
          <p className="font-headline font-bold text-on-surface">{r.school_name}</p>
          <p className="text-sm text-on-surface-variant">
            {r.full_name} · {r.role} · {LEARNER_BAND_LABEL[r.learner_band]} learners
          </p>
          <p className="text-sm">
            <a href={`mailto:${r.email}`} className="text-primary hover:underline">{r.email}</a>
            {r.phone ? ` · ${r.phone}` : ""}
          </p>
        </div>
        <div className="text-right space-y-1">
          <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${STATUS_TONE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
          <p className="text-xs text-on-surface-variant">{when}</p>
        </div>
      </div>
      {r.message && <p className="whitespace-pre-wrap text-sm text-on-surface">{r.message}</p>}
      <div className="space-y-2">
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant" htmlFor={`note-${r.id}`}>
          Internal note
        </label>
        <textarea id={`note-${r.id}`} name="internalNote" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={fieldClass} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button className={linkButtonClass} disabled={pending} onClick={() => run({ internalNote: note }, "Note saved.")}>Save note</button>
        {r.status === "new" && (
          <button className={linkButtonClass} disabled={pending} onClick={() => run({ status: "contacted" }, null)}>Mark contacted</button>
        )}
        {r.status !== "closed" && (
          <button className={linkButtonClass} disabled={pending} onClick={() => run({ status: "closed" }, null)}>Close</button>
        )}
        {r.status === "closed" && (
          <button className={linkButtonClass} disabled={pending} onClick={() => run({ status: "new" }, null)}>Reopen</button>
        )}
        <Link href={`/super-admin/dashboard?name=${encodeURIComponent(r.school_name)}`} className={linkButtonClass}>Create school</Link>
        {message && <span role="status" className="text-xs font-semibold text-on-surface">{message}</span>}
      </div>
    </li>
  );
}

export function DemoRequestTable({ requests, whenById }: { requests: DemoRequestRow[]; whenById: Record<string, string> }) {
  if (requests.length === 0) return <p className="text-sm text-on-surface-variant">No demo requests yet.</p>;
  return (
    <ul className="space-y-4">
      {requests.map((r) => <DemoRequestItem key={r.id} r={r} when={whenById[r.id]} />)}
    </ul>
  );
}
