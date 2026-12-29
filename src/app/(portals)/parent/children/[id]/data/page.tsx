import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { listUpcomingAbsences } from "@/features/absences/queries";
import { listIncidentAttachments, listLearnerPhotos } from "@/features/attachments/queries";
import { listFeeEntries } from "@/features/fees/queries";
import { getChild, listChildUpdates } from "@/features/guardians/queries";
import { getLearnerCare } from "@/features/learner-care/queries";
import { PrintButton } from "@/features/marks/components/PrintButton";
import { listReportCards } from "@/features/marks/queries";
import { ChildCopySections } from "@/features/privacy/components/ChildCopySections";
import { getChildCopy } from "@/features/privacy/queries";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { translatorOf } from "@/lib/i18n";

const FROM_THE_START = "2000-01-01";

/** A parent's own copy of what the school keeps about their child in EduFlow. */
export default async function ChildDataPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, requireRole("parent")]);
  const t = translatorOf(me);
  const child = await getChild(id); // RLS: only the parent's own children
  if (!child) notFound();
  const [copy, updates, photos, absences, reports, fees, care, school] = await Promise.all([
    getChildCopy(child.id, me.id),
    listChildUpdates(child.id),
    listLearnerPhotos(child.id),
    listUpcomingAbsences(child.id, FROM_THE_START),
    listReportCards(child.id),
    listFeeEntries(child.id),
    getLearnerCare(child.id),
    me.school_id ? getSchool(me.school_id) : null,
  ]);
  const files = await listIncidentAttachments(updates.map((u) => u.id));
  return (
    <div className="flex max-w-3xl flex-col gap-6" data-testid="child-copy">
      <PageHeader
        title={`${child.firstName} ${child.lastName}`}
        subtitle={t("What {school} keeps in EduFlow, as shown to {name} ({email}) on {date}.", {
          school: school?.name ?? t("the school"), name: me.full_name, email: me.email, date: formatDate(new Date(), t.language),
        })}
        backHref={`/parent/children/${child.id}`}
      />
      <PrintButton />
      <ChildCopySections copy={copy} className={child.className} updates={updates} files={files} photos={photos} absences={absences} reports={reports} fees={fees} care={care} />
      <p className="text-sm text-ink-muted">
        {t("Not shown here: records only staff can see, such as detentions, incident reports the school did not share, notes on the register and fundraiser amounts, and another parent's messages. Ask the school if you want those. Homework, announcements and the calendar are for the whole class or school, and are in the app.")}
      </p>
    </div>
  );
}
