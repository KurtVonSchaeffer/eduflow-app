import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { listLinkedChildren } from "@/features/guardians/queries";
import { AddChildForm } from "./add-child-form";
import { getT } from "@/lib/i18n/server";

export default async function AddChildPage() {
  const t = await getT();
  const children = await listLinkedChildren();
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <PageHeader title={t("Your children")} subtitle={t("Link another child with the code from the school's letter.")} />
      <Card title={t("Linked")}>
        {children.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("No children linked yet.")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {children.map((c) => (
              <li key={c.id} className="flex items-center gap-3 font-medium text-ink">
                <Avatar name={`${c.firstName} ${c.lastName}`} tone="peach" size="sm" />
                {c.firstName} {c.lastName}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <AddChildForm />
    </div>
  );
}
