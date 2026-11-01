import { PageHeader } from "@/components/ui/page-header";
import { ObservationTypesEditor } from "@/features/grade-views/components/ObservationTypesEditor";
import { PhasesForm } from "@/features/grade-views/components/PhasesForm";
import { listObservationTypes, listPhases } from "@/features/grade-views/queries";
import { getSchool } from "@/features/schools/queries";
import { updateSchoolEmailAlerts } from "@/features/settings/actions";
import { EmailAlertsForm } from "@/features/settings/components/EmailAlertsForm";
import { requireRole } from "@/lib/auth";

export default async function AdminSettingsPage() {
  const profile = await requireRole("admin");
  const [school, phases, types] = await Promise.all([
    profile.school_id ? getSchool(profile.school_id) : null,
    listPhases(),
    listObservationTypes(),
  ]);
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title="Settings" subtitle={school ? `How EduFlow works for ${school.name}.` : "How EduFlow works for your school."} />
      <EmailAlertsForm
        action={updateSchoolEmailAlerts}
        name="parentEmailAlerts"
        label="Email parents when an update is approved"
        hint="Parents get a short email saying there is a new update, with a link to sign in. The email never includes what happened. Each parent can also turn these emails off for themselves."
        enabled={school?.parent_email_alerts ?? true}
        onMessage="Saved. Parents will be emailed when you approve an update."
        offMessage="Saved. Parents will not be emailed. They can still read updates when they sign in."
        testId="school-email-alerts"
      />
      {phases.length > 0 && <PhasesForm phases={phases} />}
      <ObservationTypesEditor phases={phases} types={types} />
    </div>
  );
}
