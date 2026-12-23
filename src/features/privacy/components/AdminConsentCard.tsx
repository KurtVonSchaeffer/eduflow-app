import { Card } from "@/components/ui/card";
import type { ConsentState } from "@/features/privacy/queries";
import { flaggedLearnerFields } from "@/features/privacy/inventory";

export function AdminConsentCard({ consent }: { consent: ConsentState }) {
  const flagged = flaggedLearnerFields();
  return (
    <Card title="POPIA consent">
      <p className="text-sm text-ink-muted" data-testid="admin-consent-status">
        {consent.consented
          ? `Consent on file (notice ${consent.noticeVersion}).`
          : "No parental consent yet. After the school grace period, date of birth, contacts, health notes and updates stay blocked. Attendance continues."}
      </p>
      <div className="mt-4">
        <h3 className="text-sm font-semibold text-ink">Fields flagged for review</h3>
        <ul className="mt-2 list-disc pl-5 text-sm text-ink-muted">
          {flagged.map((f) => (
            <li key={`${f.table}.${f.field}`}>
              {f.table}.{f.field}: collected without a clear operational need. Leave blank unless the school has a documented reason.
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
