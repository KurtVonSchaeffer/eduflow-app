import Link from "next/link";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { DeletionDecision } from "@/features/privacy/components/DeletionDecision";
import { GraceForm } from "@/features/privacy/components/GraceForm";
import { flaggedLearnerFields } from "@/features/privacy/inventory";
import {
  listDecidedDeletionRequests,
  listLearnersWithoutConsent,
  listNotAccepted,
  listOpenDeletionRequests,
  NOT_ACCEPTED_SHOWN,
} from "@/features/privacy/queries";
import { getSchool } from "@/features/schools/queries";
import { updateConsentGrace } from "@/features/settings/actions";
import { requireRole } from "@/lib/auth";
import { formatDate, plural } from "@/lib/format";

const linkClass = "font-semibold text-ink underline underline-offset-2";

/** Parents' requests to delete a child's records, consent still outstanding, and the grace end date. */
export default async function PrivacyRequestsPage() {
  const profile = await requireRole("admin");
  const [open, decided, notAccepted, outstanding, school] = await Promise.all([
    listOpenDeletionRequests(),
    listDecidedDeletionRequests(),
    listNotAccepted(),
    listLearnersWithoutConsent(),
    profile.school_id ? getSchool(profile.school_id) : null,
  ]);
  const flagged = flaggedLearnerFields();
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <PageHeader title="Privacy" subtitle="Requests from parents about their child's information." />
      <GraceForm endsOn={school?.consent_grace_ends_on ?? ""} action={updateConsentGrace} />
      <Card title="Learners without consent">
        {outstanding.length === 0 ? (
          <p className="text-sm text-ink-muted">Every active learner has consent on file.</p>
        ) : (
          <ul className="list-disc pl-5 text-sm text-ink" data-testid="outstanding-consent">
            {outstanding.map((s) => (
              <li key={s.id}>{s.name} · {s.admissionNumber}</li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Asked to delete records">
        {open.length === 0 ? (
          <p className="text-sm text-ink-muted">No requests waiting.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line" data-testid="deletion-requests">
            {open.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 basis-60 text-sm [overflow-wrap:anywhere]">
                  <p>
                    <Link href={`/admin/students/${r.studentId}`} className={linkClass}>{r.learnerName}</Link>
                    <span className="text-ink-muted"> {r.admissionNumber}</span>
                  </p>
                  <p className="mt-1 text-ink">{`${r.askedBy} asked on ${formatDate(r.createdAt)}.`}</p>
                  <p className="mt-1 text-ink-muted">{`Linked parents: ${r.parents.join(", ") || "none"}.`}</p>
                  {r.started && <p className="mt-1 font-semibold text-ink">Deleting started but did not finish. Delete again to finish it.</p>}
                </div>
                <DeletionDecision requestId={r.id} learnerName={r.learnerName} started={r.started} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Privacy policy not accepted yet">
        {notAccepted.total === 0 ? (
          <p className="text-sm text-ink-muted">Every linked parent has accepted it.</p>
        ) : (
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-ink">
              {`${plural(notAccepted.total, "parent link")} still to accept. Parents are asked when they open EduFlow. Nothing is hidden from them or from teachers meanwhile.`}
            </p>
            <ul className="flex flex-col divide-y divide-line" data-testid="not-accepted">
              {notAccepted.parents.map((p) => (
                <li key={p.key} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2 [overflow-wrap:anywhere]">
                  <span className="text-ink">{p.parentName} <span className="text-ink-muted">{p.email}</span></span>
                  <Link href={`/admin/students/${p.studentId}`} className={linkClass}>{p.learnerName}</Link>
                </li>
              ))}
            </ul>
            {notAccepted.total > NOT_ACCEPTED_SHOWN && <p className="text-ink-muted">{`Showing the first ${NOT_ACCEPTED_SHOWN}.`}</p>}
          </div>
        )}
      </Card>
      <Card title="Learner fields under review">
        <ul className="list-disc pl-5 text-sm text-ink-muted">
          {flagged.map((f) => (
            <li key={`${f.table}.${f.field}`}>
              {f.table}.{f.field}
            </li>
          ))}
        </ul>
      </Card>
      {decided.length > 0 && (
        <Card title="Answered">
          <ul className="flex flex-col divide-y divide-line text-sm" data-testid="deletion-answers">
            {decided.map((r) => (
              <li key={r.id} className="py-2 text-ink">
                {r.approved ? "Records deleted" : `Kept ${r.learnerName ?? "a learner deleted later"}'s records`}
                <span className="text-ink-muted">{` ${[r.decidedAt && formatDate(r.decidedAt), r.decidedBy].filter(Boolean).join(", ")}`}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
