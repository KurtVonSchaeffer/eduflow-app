import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { nextAcademicYear } from "@/features/rollover/logic";
import { RolloverWizard } from "@/features/rollover/components/RolloverWizard";
import { listActiveClassesForRollover } from "@/features/rollover/queries";
import { listSchoolGradeOptions } from "@/features/classes/queries";

export default async function RolloverPage() {
  const [classes, gradeOptions] = await Promise.all([listActiveClassesForRollover(), listSchoolGradeOptions()]);
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Move to a new year" subtitle="Move every class and learner on to the next school year." backHref="/admin/classes" />
      {classes.length === 0 ? (
        <EmptyState
          illustration="folder"
          title="No classes to move on"
          body="Create classes and add learners first."
          action={
            <Button asChild>
              <Link href="/admin/classes">Go to classes</Link>
            </Button>
          }
        />
      ) : (
        <RolloverWizard classes={classes} defaultYear={nextAcademicYear(classes.map((c) => c.academicYear))} gradeOptions={gradeOptions} />
      )}
    </div>
  );
}
