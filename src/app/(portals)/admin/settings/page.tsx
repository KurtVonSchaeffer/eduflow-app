import { PageHeader } from "@/components/ui/page-header";
import { ObservationTypesEditor } from "@/features/grade-views/components/ObservationTypesEditor";
import { PhasesForm } from "@/features/grade-views/components/PhasesForm";
import { listObservationTypes, listPhases } from "@/features/grade-views/queries";
import { PhoneNotifications } from "@/features/push/components/PhoneNotifications";
import { pushEnv } from "@/lib/env";
import { getSchool } from "@/features/schools/queries";
import { updateMyEmailAlerts, updateSchoolAbsenceAlerts, updateSchoolDirectContact, updateSchoolEmailAlerts } from "@/features/settings/actions";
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
        action={updateMyEmailAlerts}
        name="emailAlerts"
        title="Your email alerts"
        label="Email me about updates to review"
        hint="Only for you. We email you when a teacher submits an update. The email only names the learner and the teacher, with a link to EduFlow."
        enabled={profile.email_alerts}
        onMessage="Saved. We will email you when an update is waiting for review."
        offMessage="Saved. We will not email you. Updates to review still show under Incidents."
        testId="my-email-alerts"
      />
      {pushEnv() && <PhoneNotifications />}
      <EmailAlertsForm
        action={updateSchoolEmailAlerts}
        name="parentEmailAlerts"
        title="Parent email alerts"
        label="Email parents about updates, photos, messages, homework, fees and report cards"
        hint="Parents get a short email saying there is something new, with a link to sign in. The email never includes the details, such as what happened, the photo or the amount. Each parent can also turn these emails off for themselves."
        enabled={school?.parent_email_alerts ?? true}
        onMessage="Saved. Parents will be emailed when there is something new."
        offMessage="Saved. Parents will not be emailed. They can still see everything when they sign in."
        testId="school-email-alerts"
      />
      <EmailAlertsForm
        action={updateSchoolAbsenceAlerts}
        name="parentAbsenceAlerts"
        title="Absence emails"
        label="Email parents when a learner is marked absent"
        hint="When a teacher saves today's register, parents of learners marked absent get a short email saying so, with a link to sign in. Notes are never included. Each parent can also turn these emails off for themselves."
        enabled={school?.parent_absence_alerts ?? false}
        onMessage="Saved. Parents will be emailed when their child is marked absent."
        offMessage="Saved. Parents will not be emailed about absences. They can still see attendance when they sign in."
        testId="school-absence-alerts"
      />
      <EmailAlertsForm
        action={updateSchoolDirectContact}
        name="directParentContact"
        title="Photos and messages"
        label="Let class teachers send photos and messages straight to parents"
        hint="These are not reviewed before parents see them. Parents can write back to their child's class teachers. You can see every photo and message on the learner's page, and remove photos. Check that you have permission to photograph learners first."
        enabled={school?.direct_parent_contact ?? false}
        onMessage="Saved. Class teachers and parents can now contact each other directly."
        offMessage="Saved. No new photos or messages can be sent. Photos already sent stay visible to parents."
        testId="school-direct-contact"
      />
      {phases.length > 0 && <PhasesForm phases={phases} />}
      <ObservationTypesEditor phases={phases} types={types} />
    </div>
  );
}
