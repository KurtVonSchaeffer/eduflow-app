import { Card } from "@/components/ui/card";
import { getLearnerCare, isStudentActive } from "@/features/learner-care/queries";
import { LearnerCareEditor } from "./LearnerCareEditor";

/** Parent child page: contact and medical details the family keeps up to date (active learners only). */
export async function ParentCareSection({ studentId, firstName }: { studentId: string; firstName: string }) {
  if (!(await isStudentActive(studentId))) return null;
  const care = await getLearnerCare(studentId);
  return (
    <Card>
      <h2 className="font-headline text-lg font-extrabold text-ink">Contact and medical details</h2>
      <p className="mt-1 mb-5 text-sm text-ink-muted">
        Keep these up to date so the school can reach you and look after {firstName}. The school&apos;s staff who work with {firstName} can see
        these details.
      </p>
      <LearnerCareEditor studentId={studentId} contacts={care.contacts} medical={care.medical} />
    </Card>
  );
}
