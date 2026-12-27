import { PageHeader } from "@/components/ui/page-header";
import { PhoneNotifications } from "@/features/push/components/PhoneNotifications";
import { pushEnv } from "@/lib/env";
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
        label="Email me about reviews and messages from parents"
        hint="We email you when changes are requested, when your update is shared with parents, or when a parent writes to you. The email only names the learner and links to EduFlow."
        enabled={profile.email_alerts}
        onMessage="Saved. We will email you about reviews and messages."
        offMessage="Saved. We will not email you. You can still see reviews and messages in EduFlow."
        testId="my-email-alerts"
      />
      {pushEnv() && <PhoneNotifications />}
    </div>
  );
}
