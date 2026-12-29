import { Card } from "@/components/ui/card";
import type { Slip, SlipLearner } from "@/features/permission-slips/queries";
import { formatSchoolDate } from "@/features/attendance/logic";
import { formatDateTime } from "@/lib/format";

/** Staff: what was asked, then learners by answer, the ones to follow up first. */
export function SlipAnswers({ slip, learners, showClass = false }: { slip: Slip; learners: SlipLearner[]; showClass?: boolean }) {
  const groups = [
    { title: "Not answered", learners: learners.filter((l) => l.allowed === null) },
    { title: "No", learners: learners.filter((l) => l.allowed === false) },
    { title: "Yes", learners: learners.filter((l) => l.allowed === true) },
  ];
  return (
    <>
      <Card>
        <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{slip.details}</p>
        <p className="mt-3 text-sm text-ink-muted">{`Answers close at the end of ${formatSchoolDate(slip.answerBy)}.${slip.remindedAt ? ` Last reminder: ${formatDateTime(slip.remindedAt)}.` : ""}`}</p>
      </Card>
      {learners.length === 0 && <p className="text-sm text-ink-muted">There are no learners to show.</p>}
      {groups.filter((g) => g.learners.length > 0).map((g) => (
        <Card key={g.title} title={`${g.title} (${g.learners.length})`}>
          <ul className="flex flex-col divide-y divide-line" data-testid={`slip-${g.title.toLowerCase().replace(" ", "-")}`}>
            {g.learners.map((l) => (
              <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm">
                <p className="min-w-0 font-semibold [overflow-wrap:anywhere] text-ink">
                  {l.name}
                  {showClass && <span className="font-normal text-ink-muted">{`, ${l.className ?? "no class"}`}</span>}
                </p>
                {l.answeredAt && <p className="[overflow-wrap:anywhere] text-ink-muted">{`${l.parentName}, ${formatDateTime(l.answeredAt)}`}</p>}
                {!l.answeredAt && !l.hasParent && <p className="text-ink-muted">No parent on EduFlow. Use a paper slip.</p>}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </>
  );
}
