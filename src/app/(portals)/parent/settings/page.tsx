import { PageHeader } from "@/components/ui/page-header";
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
        label="Email me when the school shares a new update"
        hint="The email only says there is a new update and links to EduFlow. Sign in to read it."
        enabled={profile.email_alerts}
        onMessage="Saved. We will email you when there is a new update."
        offMessage="Saved. We will not email you. You can still read updates here."
        testId="my-email-alerts"
      />
      {school && !school.parent_email_alerts && (
        <p role="note" className="rounded-card bg-surface-muted px-5 py-4 text-sm text-ink-muted">
          {school.name} has switched off email alerts for now, so you will not get emails even with this setting on.
        </p>
      )}
    </div>
  );
}
