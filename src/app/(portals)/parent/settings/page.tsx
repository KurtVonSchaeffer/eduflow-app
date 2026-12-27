import { PageHeader } from "@/components/ui/page-header";
import { PhoneNotifications } from "@/features/push/components/PhoneNotifications";
import { pushEnv } from "@/lib/env";
import { getSchool } from "@/features/schools/queries";
import { updateMyEmailAlerts } from "@/features/settings/actions";
import { EmailAlertsForm } from "@/features/settings/components/EmailAlertsForm";
import { requireRole } from "@/lib/auth";

export default async function ParentSettingsPage() {
  const profile = await requireRole("parent");
  const school = profile.school_id ? await getSchool(profile.school_id) : null;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <PageHeader title="Settings" subtitle={`Signed in as ${profile.email}`} />
      <EmailAlertsForm
        action={updateMyEmailAlerts}
        name="emailAlerts"
        label="Email me when there is something new from school"
        hint="For example a new update, photo, message, homework, school fee or report card. The email only says there is something new and links to EduFlow. Sign in to see it."
        enabled={profile.email_alerts}
        onMessage="Saved. We will email you when there is something new."
        offMessage="Saved. We will not email you. You can still see everything here."
        testId="my-email-alerts"
      />
      {pushEnv() && <PhoneNotifications />}
      {school && !school.parent_email_alerts && (
        <p role="note" className="rounded-card bg-surface-muted px-5 py-4 text-sm text-ink-muted">
          {school.name} has switched off email alerts for now, so you will not get emails even with this setting on.
        </p>
      )}
    </div>
  );
}
