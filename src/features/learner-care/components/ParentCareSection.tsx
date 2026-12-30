import { Card } from "@/components/ui/card";
import { getLearnerCare, isStudentActive } from "@/features/learner-care/queries";
import { LearnerCareEditor } from "./LearnerCareEditor";
import { getT } from "@/lib/i18n/server";

/** Parent child page: contact and medical details the family keeps up to date (active learners only). */
export async function ParentCareSection({ studentId, firstName }: { studentId: string; firstName: string }) {
  if (!(await isStudentActive(studentId))) return null;
  const t = await getT();
  const care = await getLearnerCare(studentId);
  return (
    <Card>
      <h2 className="font-headline text-lg font-extrabold text-ink">{t("Contact and medical details")}</h2>
      <p className="mt-1 mb-5 text-sm text-ink-muted">
        {t("Keep these up to date so the school can reach you and look after {name}. The school's staff who work with {name} can see these details.", { name: firstName })}
      </p>
      <LearnerCareEditor studentId={studentId} contacts={care.contacts} medical={care.medical} />
    </Card>
  );
}
