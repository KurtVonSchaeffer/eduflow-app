import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ThreadList } from "@/features/messages/components/ThreadList";
import { listThreads } from "@/features/messages/queries";

export default async function ParentMessagesPage() {
  const threads = await listThreads();
  return (
    <div>
      <PageHeader title="Messages" subtitle="Write to your child's class teachers." />
      {threads.length === 0 ? (
        <EmptyState illustration="chat" title="No children linked yet" body="Add your child first, then you can write to their teachers." />
      ) : (
        <ThreadList threads={threads} hrefOf={(t) => `/parent/messages/${t.studentId}`} nameOf={(t) => `${t.studentName}'s teachers`} />
      )}
    </div>
  );
}
