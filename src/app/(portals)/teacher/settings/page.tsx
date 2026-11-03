import { PageHeader } from "@/components/ui/page-header";
import { updateMyEmailAlerts } from "@/features/settings/actions";
import { EmailAlertsForm } from "@/features/settings/components/EmailAlertsForm";
import { requireRole } from "@/lib/auth";

export default async function TeacherSettingsPage() {
  const profile = await requireRole("teacher");
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <PageHeader title="Settings" subtitle={`Signed in as ${profile.email}`} />
      <EmailAlertsForm
        action={updateMyEmailAlerts}
        name="emailAlerts"
        label="Email me when an update I wrote is reviewed"
        hint="We email you when changes are requested or when your update is shared with parents. The email only names the learner and links to EduFlow."
        enabled={profile.email_alerts}
        onMessage="Saved. We will email you when your updates are reviewed."
        offMessage="Saved. We will not email you. You can still see reviews under Incidents."
        testId="my-email-alerts"
      />
    </div>
  );
}
