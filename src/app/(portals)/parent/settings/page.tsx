import { PageHeader } from "@/components/ui/page-header";
import { PhoneNotifications } from "@/features/push/components/PhoneNotifications";
import { pushEnv } from "@/lib/env";
import { getSchool } from "@/features/schools/queries";
import { updateMyEmailAlerts } from "@/features/settings/actions";
import { EmailAlertsForm } from "@/features/settings/components/EmailAlertsForm";
import { requireRole } from "@/lib/auth";
import { LanguageForm } from "@/features/settings/components/LanguageForm";
import { translatorOf } from "@/lib/i18n";

export default async function ParentSettingsPage() {
  const profile = await requireRole("parent");
  const t = translatorOf(profile);
  const school = profile.school_id ? await getSchool(profile.school_id) : null;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <PageHeader title={t("Settings")} subtitle={t("Signed in as {email}", { email: profile.email })} />
      <LanguageForm language={t.language} />
      <EmailAlertsForm
        action={updateMyEmailAlerts}
        name="emailAlerts"
        label={t("Email me when there is something new from school")}
        hint={t("For example a new update, photo, message, homework, school fee or report card. The email only says there is something new and links to EduFlow. Sign in to see it.")}
        enabled={profile.email_alerts}
        onMessage={t("Saved. We will email you when there is something new.")}
        offMessage={t("Saved. We will not email you. You can still see everything here.")}
        testId="my-email-alerts"
      />
      {pushEnv() && <PhoneNotifications />}
      {school && !school.parent_email_alerts && (
        <p role="note" className="rounded-card bg-surface-muted px-5 py-4 text-sm text-ink-muted">
          {t("{school} has switched off email alerts for now, so you will not get emails even with this setting on.", { school: school.name })}
        </p>
      )}
    </div>
  );
}
