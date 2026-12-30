import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ThreadList } from "@/features/messages/components/ThreadList";
import { listThreads } from "@/features/messages/queries";
import { getT } from "@/lib/i18n/server";

export default async function ParentMessagesPage() {
  const t = await getT();
  const threads = await listThreads();
  return (
    <div>
      <PageHeader title={t("Messages")} subtitle={t("Write to your child's class teachers.")} />
      {threads.length === 0 ? (
        <EmptyState illustration="chat" title={t("No children linked yet")} body={t("Add your child first, then you can write to their teachers.")} />
      ) : (
        <ThreadList threads={threads} hrefOf={(thread) => `/parent/messages/${thread.studentId}`} nameOf={(thread) => t("{name}'s teachers", { name: thread.studentName })} />
      )}
    </div>
  );
}
