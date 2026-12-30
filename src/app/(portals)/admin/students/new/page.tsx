import { PageHeader } from "@/components/ui/page-header";
import { sastToday } from "@/features/attendance/logic";
import { StudentForm } from "@/features/roster/components/StudentForm";
import { listClassOptions } from "@/features/roster/queries";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";

export default async function NewStudentPage() {
  const profile = await requireRole("admin");
  const school = profile.school_id ? await getSchool(profile.school_id) : null;
  const graceOpen = !!school?.consent_grace_ends_on && school.consent_grace_ends_on >= sastToday(new Date());
  const classes = await listClassOptions();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add student" backHref="/admin/students" />
      <StudentForm classes={classes} consentOnFile={graceOpen} />
    </div>
  );
}
